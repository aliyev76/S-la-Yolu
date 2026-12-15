import { Pool, QueryResult, QueryResultRow } from 'pg';
import { env } from './env';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  const res = await pool.query<T>(text, params);
  const duration = Date.now() - start;
  if (env.NODE_ENV === 'development' && duration > 50) {
    console.log(`[DB] Executed query in ${duration}ms (rows: ${res.rowCount})`);
  }
  return res;
}

export async function testDbConnection(): Promise<boolean> {
  try {
    const res = await pool.query('SELECT PostGIS_Full_Version()');
    console.log('✅ PostgreSQL + PostGIS connected successfully:');
    console.log(`   ${res.rows[0].postgis_full_version.split('\n')[0]}`);
    return true;
  } catch (err) {
    console.error('❌ Failed to connect to PostgreSQL / PostGIS:', err);
    return false;
  }
}
