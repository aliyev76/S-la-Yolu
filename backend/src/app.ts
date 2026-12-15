import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { apiRouter } from './routes/api.router';
import { testDbConnection } from './config/db';
import { testRedisConnection } from './config/redis';
import { env } from './config/env';

export const app = express();

const allowedOrigins = env.ALLOWED_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  helmet({
    crossOriginEmbedderPolicy: { policy: 'credentialless' },
  })
);

// Explicit Permissions-Policy header (Nuclei hardening)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader(
    'Permissions-Policy',
    'geolocation=(self), camera=(), microphone=(), payment=(), usb=()'
  );
  next();
});

// SEC-05: Strict Origin Allowlist (Never reflect arbitrary Origins)
app.use(
  cors({
    origin(origin, callback) {
      // Allow server-to-server / same-origin requests without Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '256kb' }));

// Health Check
app.get('/health', async (_req: Request, res: Response) => {
  const [dbOk, redisOk] = await Promise.all([
    testDbConnection(),
    testRedisConnection(),
  ]);

  const healthy = dbOk && redisOk;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'UP' : 'DOWN',
    timestamp: new Date().toISOString(),
    services: {
      postgis: dbOk ? 'HEALTHY' : 'UNHEALTHY',
      redis: redisOk ? 'HEALTHY' : 'UNHEALTHY',
    },
  });
});

// API v1 Routing
app.use('/api/v1', apiRouter);

// Global Sanitized Error Handler (Never leak internal SQL constraint names or parser internals - SEC-03)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: 'INVALID_JSON',
      message: 'Malformed JSON payload.',
    });
    return;
  }
  console.error('Unhandled Server Error:', err);
  const status = typeof err.status === 'number' ? err.status : 500;
  res.status(status).json({
    error: status < 500 ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR',
    message: status < 500 ? 'Invalid request parameters.' : 'An unexpected server error occurred.',
  });
});
