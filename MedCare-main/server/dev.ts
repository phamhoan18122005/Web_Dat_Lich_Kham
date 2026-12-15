import { createServer } from 'node:http';
import { createServer as createViteServer } from 'vite';
import { createApp } from './app.js';
import { closePool } from './config/db.js';
import { ensureExtensionSchema } from './sql/initExtension.js';

/** Khoi dong server va xu ly loi trong qua trinh khoi dong. */
async function main() {
  try {
    await ensureExtensionSchema();
    console.log('[MedCare] Đã đồng bộ schema mở rộng trên MySQL.');
  } catch (err) {
    console.error(
      '[MedCare] Không thể kết nối hoặc đồng bộ MySQL. Kiểm tra .env và MySQL service:',
      (err as Error).message
    );
  }

  const app = createApp({ serveDist: false });
  const server = createServer(app);
  const vite = await createViteServer({
    configFile: './vite.config.ts',
    server: {
      middlewareMode: true,
      ws: process.env.DISABLE_HMR === 'true' ? false : { server },
    },
    appType: 'spa',
  });
  app.use(vite.middlewares);

  const port = parseInt(process.env.DEV_PORT || '3000', 10);
  server.listen(port, '0.0.0.0', () => {
    console.log(`[MedCare] Frontend và API đang chạy tại http://localhost:${port}`);
  });

  const shutdown = async () => {
    server.close();
    await vite.close();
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
