import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config/index.js';

/** GET /api/v1/status — service banner (the HTML dashboard lives at /). */
export function status(req, res) {
  res.json({
    service: config.serviceName,
    version: config.version,
    environment: config.env,
    apiPrefix: config.apiPrefix,
    frontendBuilt: fs.existsSync(path.join(config.frontendDist, 'index.html')),
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}
