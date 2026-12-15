import { app } from './app';
import { env } from './config/env';
import { testDbConnection, pool } from './config/db';
import { testRedisConnection, redis } from './config/redis';

async function bootstrap() {
  console.log('🚀 Initializing Sıla Yolu Corridor Engine Backend...');

  // 1. Validate connectivity
  const dbOk = await testDbConnection();
  if (!dbOk) {
    console.error('❌ Aborting: Database connection could not be established.');
    process.exit(1);
  }

  const redisOk = await testRedisConnection();
  if (!redisOk) {
    console.error('❌ Aborting: Redis connection could not be established.');
    process.exit(1);
  }

  // 2. Start HTTP server
  const server = app.listen(env.PORT, () => {
    console.log(`\n======================================================`);
    console.log(`✅ Sıla Yolu Corridor Backend listening on port ${env.PORT}`);
    console.log(`🌐 Base API URL: http://localhost:${env.PORT}/api/v1`);
    console.log(`💓 Health Check: http://localhost:${env.PORT}/health`);
    console.log(`======================================================\n`);
  });

  // 3. Graceful shutdown handler
  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      console.log('HTTP server closed.');
      await pool.end();
      console.log('PostgreSQL pool drained.');
      redis.disconnect();
      console.log('Redis disconnected.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
