import { ping } from '../db/pool.js';

const service = {
  name: 'ecom-api',
  version: '0.1.0',
};

export const liveness = () => ({
  status: 'ok',
  service: service.name,
  version: service.version,
  uptimeSeconds: Math.round(process.uptime()),
  timestamp: new Date().toISOString(),
});

/** Readiness = the process can serve traffic AND MySQL answers. */
export async function readiness() {
  const started = process.hrtime.bigint();
  try {
    await ping();
    const latencyMs = Number(process.hrtime.bigint() - started) / 1e6;
    return {
      status: 'ready',
      service: service.name,
      checks: {
        database: { status: 'up', latencyMs: Math.round(latencyMs * 100) / 100 },
      },
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    return {
      status: 'not_ready',
      service: service.name,
      checks: {
        database: { status: 'down', error: err?.code || err?.message || 'unknown error' },
      },
      timestamp: new Date().toISOString(),
    };
  }
}

export async function detailed() {
  const ready = await readiness();
  const memory = process.memoryUsage();
  return {
    ...ready,
    process: {
      pid: process.pid,
      node: process.version,
      platform: process.platform,
      memory: {
        rssMb: Math.round((memory.rss / 1024 / 1024) * 10) / 10,
        heapUsedMb: Math.round((memory.heapUsed / 1024 / 1024) * 10) / 10,
      },
      uptimeSeconds: Math.round(process.uptime()),
    },
  };
}
