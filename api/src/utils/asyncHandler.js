/**
 * Wraps an async route handler so rejected promises reach the error middleware.
 * (Express 5 forwards rejected promises automatically, but keeping the helper
 * makes the intent explicit and keeps controllers readable.)
 */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
