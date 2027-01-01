/**
 * Liveness/readiness check for scripts & deploy gates.
 * Usage: npm run health   (exits non-zero when the API is not ready)
 */
const port = process.env.PORT || 4004;
const base = process.env.API_BASE_URL || `http://127.0.0.1:${port}`;

async function check(path) {
  try {
    const res = await fetch(`${base}${path}`);
    const body = await res.json();
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    return { ok: false, status: 0, error: err.message };
  }
}

const live = await check('/health');
const ready = await check('/health/ready');

console.log(`live  /health       -> ${live.status} ${live.body?.status || live.error || ''}`);
console.log(`ready /health/ready -> ${ready.status} ${ready.body?.status || ready.error || ''}`);
if (!live.body?.checks) console.log('');

if (!live.ok || !ready.ok) process.exit(1);
