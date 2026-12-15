import cors from 'cors';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { getPool } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/auth.js';
import { appointmentRouter } from './routes/appointmentRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { bootstrapRouter } from './routes/bootstrapRoutes.js';
import { catalogRouter } from './routes/catalogRoutes.js';
import { patientRouter } from './routes/patientRoutes.js';
import { rescheduleRouter } from './routes/rescheduleRoutes.js';
import { slotRouter } from './routes/slotRoutes.js';

/** Khoi tao Express, gan middleware, API routes va tuy chon phuc vu frontend. */
export function createApp(options: { serveDist?: boolean } = {}) {
  const app = express();

  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await getPool().query('SELECT 1');
      res.json({ ok: true, service: 'medcare-express-api', db: 'connected' });
    } catch (err) {
      res.status(500).json({
        ok: false,
        service: 'medcare-express-api',
        db: 'error',
        error: (err as Error).message,
      });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api', bootstrapRouter);
  app.use('/api', catalogRouter);
  app.use('/api', patientRouter);
  app.use('/api', slotRouter);
  app.use('/api', appointmentRouter);
  app.use('/api', rescheduleRouter);

  // Serve the frontend build from the same origin as the API.
  const distDir = path.resolve(process.cwd(), 'dist');
  if (options.serveDist !== false && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
