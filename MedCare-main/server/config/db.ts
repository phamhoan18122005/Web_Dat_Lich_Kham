import mysql, { Pool, PoolConnection } from 'mysql2/promise';
import { env } from './env.js';

let poolInstance: Pool | null = null;

/** Tra ve connection pool dung chung de truy van co so du lieu. */
export function getPool(): Pool {
  if (!poolInstance) {
    poolInstance = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      allowPublicKeyRetrieval: true,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      dateStrings: true,
      multipleStatements: true,
    });
  }
  return poolInstance;
}

/** Chay thao tac trong transaction; commit neu thanh cong va rollback neu loi. */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Dong connection pool khi server dung. */
export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
