import { Request, Response, NextFunction } from 'express';
import { redis } from '../config/redis';

export interface RateLimitOptions {
  prefix: string;
  maxRequests: number;
  windowSeconds: number;
  message?: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `ratelimit:${options.prefix}:${rawIp}`;

    try {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, options.windowSeconds);
      }
      const ttl = await redis.ttl(key);

      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - count)));

      if (count > options.maxRequests) {
        res.setHeader('Retry-After', String(Math.max(1, ttl)));
        res.status(429).json({
          error: 'TOO_MANY_REQUESTS',
          message:
            options.message ||
            `Rate limit exceeded (${options.maxRequests} requests per ${options.windowSeconds}s). Please wait before retrying.`,
          retryAfterSeconds: Math.max(1, ttl),
        });
        return;
      }
    } catch (err) {
      // Fail-open only if Redis is unreachable, log warning
      console.warn('Rate limiter Redis warning:', err);
    }

    next();
  };
}
