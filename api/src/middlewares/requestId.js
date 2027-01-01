import crypto from 'node:crypto';

/** Echo (or create) a request id so a client report can be matched to a log line. */
export function requestId(req, res, next) {
  const incoming = req.get('x-request-id');
  req.id = typeof incoming === 'string' && incoming.trim() ? incoming.trim().slice(0, 80) : crypto.randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
}
