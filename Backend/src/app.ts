import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { routes } from './routes/index.js';
import { errorHandler } from './middleware/errors.js';
import { ApiError } from './utils/errors.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: (origin, callback) => {
    if (!origin || env.CLIENT_ORIGINS.includes(origin)) callback(null, true);
    else callback(new ApiError(403, 'Origin is not allowed'));
  } }));
  app.use(express.json({ limit: '128kb' }));
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', (_req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
  app.use('/api/v1', rateLimit({ windowMs: 60000, limit: 200, standardHeaders: 'draft-8', legacyHeaders: false }), routes);
  app.use((_req, _res) => { throw new ApiError(404, 'Endpoint not found', 'NOT_FOUND'); });
  app.use(errorHandler);
  return app;
}
