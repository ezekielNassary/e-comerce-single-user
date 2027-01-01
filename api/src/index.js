import { app } from './app.js';
import { config } from './config/index.js';
import { closePool } from './db/pool.js';
import { logger } from './utils/logger.js';

const server = app.listen(config.port, () => {
  logger.info(`ecom-api listening on http://localhost:${config.port}`, {
    env: config.env,
    api: config.apiPrefix,
  });
  // PM2 `wait_ready: true` support.
  if (typeof process.send === 'function') process.send('ready');
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received — shutting down`);
  server.close(async () => {
    try {
      await closePool();
    } finally {
      process.exit(0);
    }
  });
  // Safety net if keep-alive connections refuse to close.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection', { reason: String(reason) });
});
process.on('uncaughtException', (err) => {
  logger.error('uncaughtException', { message: err.message, stack: err.stack });
  shutdown('uncaughtException');
});
