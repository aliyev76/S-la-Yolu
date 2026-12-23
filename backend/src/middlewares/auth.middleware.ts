import { Request, Response, NextFunction } from 'express';
import { AuthService, TokenPayload } from '../services/auth.service';
import { UsersRepository } from '../repositories/users.repository';
import { redis } from '../config/redis';

const authService = new AuthService();
const usersRepo = new UsersRepository();

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
  rawToken?: string;
}

export async function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Bu işlem için giriş yapmanız gerekiyor.' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = authService.verifyToken(token);

    // 1. Check token revocation blacklist in Redis (SEC-03)
    if (payload.jti) {
      const isRevoked = await redis.get(`jwt:revoked:${payload.jti}`);
      if (isRevoked) {
        res.status(401).json({ error: 'Oturumunuz sonlandırılmış. Lütfen tekrar giriş yapın.' });
        return;
      }
    }

    // 2. Verify user still exists in PostgreSQL (prevents GDPR deleted zombie sessions - SEC-03)
    const liveUser = await usersRepo.findById(payload.userId);
    if (!liveUser) {
      res.status(401).json({
        error: 'Hesap bulunamadı veya silinmiş. Lütfen tekrar giriş yapın.',
      });
      return;
    }

    req.user = {
      userId: liveUser.id,
      email: liveUser.email,
      role: liveUser.role,
      jti: payload.jti,
      exp: payload.exp,
    };
    req.rawToken = token;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Oturum süreniz doldu veya geçersiz. Lütfen tekrar giriş yapın.' });
  }
}

export async function optionalAuthenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const payload = authService.verifyToken(token);
      const isRevoked = payload.jti ? await redis.get(`jwt:revoked:${payload.jti}`) : null;
      if (!isRevoked) {
        const liveUser = await usersRepo.findById(payload.userId);
        if (liveUser) {
          req.user = {
            userId: liveUser.id,
            email: liveUser.email,
            role: liveUser.role,
            jti: payload.jti,
            exp: payload.exp,
          };
        }
      }
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

export function requireRole(...roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden: Insufficient role privileges.',
        requiredRoles: roles,
        currentRole: req.user.role,
      });
      return;
    }

    next();
  };
}
