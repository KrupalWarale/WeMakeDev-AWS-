import 'dotenv/config';
import { z } from 'zod';

const optional = z.string().default('');
export const env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().min(60).max(604800).default(86400),
  CLIENT_ORIGINS: z.string().default('http://localhost:3000').transform(v => v.split(',').map(x => x.trim()).filter(Boolean)),
  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  CLOUDINARY_FOLDER: z.string().default('winter-ledger'),
  MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(10).default(8),
  GROQ_API_KEY: optional,
  GROQ_TEXT_MODEL: optional,
  GROQ_VISION_MODEL: optional,
  GROQ_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(45000),
  NEARBY_RADIUS_METERS: z.coerce.number().int().min(100).max(50000).default(5000),
  MIN_SHELTER_HOURS: z.coerce.number().min(1).default(24),
  MAX_CARE_UPDATE_AGE_HOURS: z.coerce.number().min(1).default(48),
  FUNDING_REQUEST_CAP_INR: z.coerce.number().int().positive().default(5000),
  FUNDING_WINDOW_DAYS: z.coerce.number().int().positive().default(30),
  FUNDING_WINDOW_CAP_INR: z.coerce.number().int().positive().default(10000),
  REQUIRED_FUNDING_REVIEWERS: z.coerce.number().int().min(2).max(10).default(2),
  REPORTER_REWARD_POINTS: z.coerce.number().int().min(0).default(100),
  OPENWEATHER_API_KEY: optional,
}).parse(process.env);
