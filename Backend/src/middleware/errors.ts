import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import multer from 'multer';
import { ApiError } from '../utils/errors.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) { res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: err.issues } }); return; }
  if (err?.code === 11000) { res.status(409).json({ error: { code: 'CONFLICT', message: 'A record with these unique details already exists' } }); return; }
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid record data' } }); return;
  }
  if (err instanceof multer.MulterError) { res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: { code: err.code, message: 'Invalid upload or file exceeds size limit' } }); return; }
  if (err?.type === 'entity.too.large') { res.status(413).json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body too large' } }); return; }
  if (err instanceof SyntaxError && 'body' in err) { res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } }); return; }
  if (err instanceof ApiError) { res.status(err.status).json({ error: { code: err.code, message: err.message } }); return; }
  console.error('Unhandled request error', err instanceof Error ? err.name : 'UnknownError');
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
};
