import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { config } from '../config/index.js';

/** 404 for unmatched API routes. */
export function notFound(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} was not found`));
}

/** Map mysql2 / body-parser failures onto the API error envelope. */
function translateError(err) {
  if (err instanceof ApiError) return err;

  // body-parser JSON syntax errors
  if (err && err.type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
  if (err && err.type === 'entity.too.large') {
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  // mysql2 driver errors
  switch (err && err.code) {
    case 'ER_DUP_ENTRY':
      return new ApiError(409, 'DUPLICATE_ENTRY', 'A record with that unique value already exists');
    case 'ER_NO_REFERENCED_ROW_2':
      return new ApiError(400, 'INVALID_REFERENCE', 'A referenced record does not exist');
    case 'ER_ROW_IS_REFERENCED_2':
      return new ApiError(409, 'RECORD_IN_USE', 'This record is still referenced by other records');
    case 'ER_DATA_TOO_LONG':
    case 'ER_TRUNCATED_WRONG_VALUE':
    case 'ER_WRONG_VALUE_FOR_TYPE':
      return new ApiError(400, 'INVALID_VALUE', 'One of the submitted values is invalid');
    case 'ER_BAD_FIELD_ERROR':
      return new ApiError(500, 'SCHEMA_MISMATCH', 'The database schema does not match the query');
    case 'ECONNREFUSED':
    case 'PROTOCOL_CONNECTION_LOST':
    case 'ETIMEDOUT':
    case 'ENOTFOUND':
      return new ApiError(503, 'DATABASE_UNAVAILABLE', 'The database is temporarily unavailable');
    default:
      return null;
  }
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const translated = translateError(err);
  const apiError = translated || ApiError.internal();

  if (apiError.status >= 500) {
    logger.error('request failed', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      code: err && err.code,
      message: err && err.message,
      stack: config.env === 'production' ? undefined : err && err.stack,
    });
  }

  const body = {
    error: {
      code: apiError.code,
      message: apiError.status >= 500 && config.env === 'production' ? 'Internal server error' : apiError.message,
      ...(apiError.details ? { details: apiError.details } : {}),
    },
  };
  if (req.id) body.error.requestId = req.id;

  res.status(apiError.status).json(body);
}
