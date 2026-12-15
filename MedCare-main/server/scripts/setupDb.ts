import fs from 'fs';
import mysql from 'mysql2/promise';
import path from 'path';
import { closePool } from '../config/db.js';
import { env } from '../config/env.js';
import { ensureExtensionSchema } from '../sql/initExtension.js';

/** Chay tac vu thiet lap database hoac khoi dong server. */
async function run() {
  const isFresh = process.argv.includes('--fresh');

  if (isFresh) {
    const schemaPath = path.resolve(process.cwd(), 'server/sql/schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    const conn = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      multipleStatements: true,
      charset: 'utf8mb4',
    });
    try {
      await conn.query(sql);
      console.log('[DB Setup] Đã khởi tạo lại CSDL gốc từ server/sql/schema.sql');
    } finally {
      await conn.end();
    }
  }

  await ensureExtensionSchema();
  console.log('[DB Setup] Đã áp dụng schema mở rộng (Phase 2) thành công.');
  await closePool();
}

run().catch((err) => {
  console.error('[DB Setup] Lỗi:', err);
  process.exit(1);
});
