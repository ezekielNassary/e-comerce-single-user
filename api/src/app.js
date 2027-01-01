import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { config } from './config/index.js';
import { requestId } from './middlewares/requestId.js';
import { notFound, errorHandler } from './middlewares/error.js';
import healthRoutes from './routes/health.routes.js';
import apiRoutes from './routes/index.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(requestId);
app.use(
  helmet({
    // The admin SPA is served from the same origin; CSP is tuned when the frontend settles.
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Request log — health probes are noisy and excluded.
app.use(
  morgan(':method :url :status :response-time ms :res[content-length] - :req[x-request-id]', {
    skip: (req) => req.path === '/health' || req.path.startsWith('/health/'),
  }),
);

// Health probes at the root (used by PM2 / nginx / uptime checks).
app.use('/health', healthRoutes);

// Versioned JSON API.
app.use(config.apiPrefix, apiRoutes);

// User uploads (product images, etc.).
app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: true }));

// Built admin dashboard (frontend `npm run build` → api/dist).
const distIndex = path.join(config.frontendDist, 'index.html');
const hasBuild = fs.existsSync(distIndex);
if (hasBuild) {
  app.use(
    express.static(config.frontendDist, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );
}

// SPA fallback for client-side routes (never for /api, /uploads or files with an extension).
if (hasBuild) {
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/health')) return next();
    if (path.extname(req.path)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(distIndex);
  });
}

// Root without a built frontend: a tiny JSON hint instead of an Express 404 page.
app.get('/', (req, res) => {
  res.json({
    service: config.serviceName,
    version: config.version,
    message: 'Frontend build not found. Run `npm run build` in frontend/ (outputs to api/dist) or use the Vite dev server on :5181.',
    api: config.apiPrefix,
    health: '/health',
  });
});

app.use(notFound);
app.use(errorHandler);
