import argon2 from 'argon2';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { UsersRepository } from '../repositories/users.repository';
import { auditRepo } from '../repositories/audit.repository';
import { redis } from '../config/redis';
import { env } from '../config/env';
import { UserRole } from '../types/models';

export interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  jti?: string;
  exp?: number;
}

const DEV_QA_EMAILS: Record<UserRole, string> = {
  TRAVELER: 'yolcu@silayolu.com',
  FIELD_AGENT: 'saha@silayolu.com',
  PARTNER: 'isletme@silayolu.com',
  ADMIN: 'admin@silayolu.com',
};

export class AuthService {
  private usersRepo: UsersRepository;

  constructor() {
    this.usersRepo = new UsersRepository();
  }

  /**
   * Public registration strictly assigns TRAVELER role (SEC-01).
   */
  async registerPublic(params: {
    email: string;
    password: string;
    fullName?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const existing = await this.usersRepo.findByEmail(params.email);
    if (existing) {
      throw new Error('Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.');
    }

    const passwordHash = await argon2.hash(params.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });

    const user = await this.usersRepo.create({
      email: params.email,
      passwordHash,
      fullName: params.fullName,
      role: 'TRAVELER',
    });

    await auditRepo.log({
      userId: user.id,
      eventType: 'AUTH_REGISTER',
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: { role: 'TRAVELER' },
    });

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return { user, token };
  }

  async login(params: {
    email: string;
    password: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const user = await this.usersRepo.findByEmail(params.email);
    if (!user) {
      await auditRepo.log({
        eventType: 'AUTH_LOGIN_FAILED',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        details: { attemptedEmailHash: crypto.createHash('sha256').update(params.email.toLowerCase()).digest('hex').substring(0, 16) },
      });
      throw new Error('E-posta adresi veya parola hatalı.');
    }

    const valid = await argon2.verify(user.password_hash, params.password);
    if (!valid) {
      await auditRepo.log({
        userId: user.id,
        eventType: 'AUTH_LOGIN_FAILED',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        details: { reason: 'BAD_PASSWORD' },
      });
      throw new Error('E-posta adresi veya parola hatalı.');
    }

    await auditRepo.log({
      userId: user.id,
      eventType: 'AUTH_LOGIN_SUCCESS',
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      details: { role: user.role },
    });

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.full_name,
        mfaEnabled: user.mfa_enabled,
      },
      token,
    };
  }

  /**
   * Development-only QA role switcher so client bundle contains zero plaintext passwords (SEC-07).
   */
  async devQuickLogin(role: UserRole, ipAddress?: string) {
    if (env.NODE_ENV !== 'development') {
      throw new Error('Development quick login is disabled outside development mode.');
    }
    const targetEmail = DEV_QA_EMAILS[role];
    const user = await this.usersRepo.findByEmail(targetEmail);
    if (!user) {
      throw new Error(`Seeded QA account for role ${role} not found.`);
    }

    await auditRepo.log({
      userId: user.id,
      eventType: 'AUTH_DEV_QUICK_LOGIN',
      ipAddress,
      details: { role: user.role },
    });

    const token = this.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.full_name,
        mfaEnabled: user.mfa_enabled,
      },
      token,
    };
  }

  async revokeToken(jti?: string, exp?: number): Promise<void> {
    if (!jti) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const ttl = exp && exp > nowSec ? exp - nowSec : 7 * 24 * 3600;
    try {
      await redis.setex(`jwt:revoked:${jti}`, ttl, '1');
    } catch {
      // ignore redis write error
    }
  }

  async deleteAccountGdpr(userId: string, jti?: string, exp?: number) {
    await this.revokeToken(jti, exp);
    const { deleted, pseudonym } = await this.usersRepo.deleteUserGdpr(userId);
    if (!deleted) {
      throw new Error('User not found or already deleted.');
    }
    return {
      success: true,
      pseudonym,
      message: 'Hesabınız ve tüm kişisel verileriniz KVKK / GDPR kapsamında kalıcı olarak silindi.',
    };
  }

  private generateToken(payload: { userId: string; email: string; role: UserRole }): string {
    return jwt.sign(
      {
        ...payload,
        jti: crypto.randomUUID(),
      },
      env.JWT_SECRET,
      { expiresIn: '7d' }
    );
  }

  verifyToken(token: string): TokenPayload {
    return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
  }
}
