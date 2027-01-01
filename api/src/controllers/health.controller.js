import * as healthService from '../services/health.service.js';

/** GET /health, /health/live — liveness: never touches the database. */
export function live(req, res) {
  res.json({ ...healthService.liveness(), requestId: req.id });
}

/** GET /health/ready — 200 when MySQL answers, 503 otherwise. */
export async function ready(req, res) {
  const result = await healthService.readiness();
  res.status(result.status === 'ready' ? 200 : 503).json({ ...result, requestId: req.id });
}

/** GET /health/detailed — readiness + process metrics. */
export async function detailed(req, res) {
  const result = await healthService.detailed();
  res.status(result.status === 'ready' ? 200 : 503).json({ ...result, requestId: req.id });
}
