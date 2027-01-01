/* Minimal structured logger — one JSON-ish line per event, no dependency. */
const stamp = () => new Date().toISOString();

const write = (level, message, meta) => {
  const line = meta && Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  const stream = level === 'error' ? process.stderr : process.stdout;
  stream.write(`[${stamp()}] ${level.toUpperCase()} ${message}${line}\n`);
};

export const logger = {
  info: (message, meta) => write('info', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  error: (message, meta) => write('error', message, meta),
};
