import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Absolute path to the api/ folder (the backend package root). */
export const API_ROOT = path.resolve(__dirname, '../..');

// Load .env by absolute path so PM2 / npm scripts work from any cwd.
dotenv.config({ path: path.join(API_ROOT, '.env') });

const requiredKeys = ['PORT', 'DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET'];
const missing = requiredKeys.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variable(s): ${missing.join(', ')}. Copy api/.env.example to api/.env and fill it in.`);
}

const resolveFromApiRoot = (value, fallback) => path.resolve(API_ROOT, value || fallback);

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT),
  apiPrefix: '/api/v1',
  serviceName: 'ecom-api',
  version: '0.1.0',
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
  /** Vite builds the admin dashboard into api/dist by default. */
  frontendDist: resolveFromApiRoot(process.env.FRONTEND_DIST, 'dist'),
  uploadDir: resolveFromApiRoot(process.env.UPLOAD_DIR, 'uploads'),
  jwtSecret: process.env.JWT_SECRET,
  adminSessionTtl: process.env.ADMIN_SESSION_TTL || '12h',
  customerSessionTtl: process.env.CUSTOMER_SESSION_TTL || '7d',
};
