import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { auditRepo } from '../repositories/audit.repository';
import { env } from '../config/env';
import { UserRole } from '../types/models';
import { z } from 'zod';

const authService = new AuthService();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  fullName: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[^<>]*$/, 'HTML tags are not permitted in fullName')
    .optional(),
  role: z.string().optional(),
});

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const { email, password, fullName, role } = parsed.data;

    // SEC-01: Strictly forbid privilege escalation via public registration
    if (role && role !== 'TRAVELER') {
      await auditRepo.log({
        eventType: 'SECURITY_PRIVILEGE_ESCALATION_BLOCKED',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        details: { attemptedRole: role, endpoint: '/api/v1/auth/register' },
      });
      res.status(403).json({
        error: 'FORBIDDEN_ROLE_ASSIGNMENT',
        message: 'Privileged roles (ADMIN, FIELD_AGENT, PARTNER) cannot be self-assigned during public registration.',
      });
      return;
    }

    const { user, token } = await authService.registerPublic({
      email,
      password,
      fullName,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
      },
      token,
    });
  } catch (err: any) {
    if (err?.code === '23505' || String(err?.message || '').includes('already exists')) {
      res.status(409).json({
        error: 'EMAIL_ALREADY_EXISTS',
        message: 'An account with this email already exists.',
      });
      return;
    }
    res.status(400).json({ error: 'Registration failed', message: 'Could not complete registration.' });
  }
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const { email, password } = parsed.data;
    const result = await authService.login({
      email,
      password,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json(result);
  } catch (err: any) {
    res.status(401).json({ error: 'Login failed', message: err.message });
  }
}

const devQuickLoginSchema = z.object({
  role: z.enum(['TRAVELER', 'FIELD_AGENT', 'PARTNER', 'ADMIN']),
});

export async function devQuickLogin(req: Request, res: Response): Promise<void> {
  if (env.NODE_ENV !== 'development') {
    res.status(403).json({ error: 'Dev quick login is disabled in production.' });
    return;
  }
  const remoteIp = req.socket.remoteAddress || '';
  const isLoopback =
    remoteIp === '127.0.0.1' ||
    remoteIp === '::1' ||
    remoteIp === '::ffff:127.0.0.1';
  if (!isLoopback) {
    res.status(403).json({ error: 'Dev quick login is restricted to local loopback.' });
    return;
  }
  const parsed = devQuickLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
    return;
  }
  try {
    const result = await authService.devQuickLogin(parsed.data.role as UserRole, req.ip);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: 'Quick login failed', message: err.message });
  }
}

export async function logout(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (req.user?.jti) {
    await authService.revokeToken(req.user.jti, req.user.exp);
    await auditRepo.log({
      userId: req.user.userId,
      eventType: 'AUTH_LOGOUT',
      ipAddress: req.ip,
    });
  }
  res.json({ success: true, message: 'Logged out and token revoked.' });
}

export async function deleteAccount(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const result = await authService.deleteAccountGdpr(
      req.user.userId,
      req.user.jti,
      req.user.exp
    );
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: 'GDPR deletion failed', message: 'Account could not be deleted.' });
  }
}

export async function getCurrentUser(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({ user: req.user });
}
