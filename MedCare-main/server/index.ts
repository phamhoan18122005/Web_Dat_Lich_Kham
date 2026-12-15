import { createApp } from './app.js';
import { closePool } from './config/db.js';
import { env } from './config/env.js';
import { ensureExtensionSchema } from './sql/initExtension.js';

/** Khoi dong server va xu ly loi trong qua trinh khoi dong. */
async function main() {
  try {
    await ensureExtensionSchema();
    console.log(`[MedCare API] Đã đồng bộ schema mở rộng trên MySQL (${env.db.database}).`);
  } catch (err) {
    console.error(
      '[MedCare API] Không thể kết nối hoặc đồng bộ MySQL. Vui lòng kiểm tra .env và MySQL service:',
      (err as Error).message
    );
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[MedCare] Đang chạy frontend và API trên cổng ${env.port}.`);
    console.log(`http://localhost:${env.port}/`);
  });

  const shutdown = async () => {
    server.close();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[MedCare] Không thể khởi động ứng dụng:', err);
  process.exitCode = 1;
});
