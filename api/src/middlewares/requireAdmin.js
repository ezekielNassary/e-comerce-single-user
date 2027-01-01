import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import * as authService from '../services/auth.service.js';

/** Guard for admin routes: requires `Authorization: Bearer <token>` and loads req.admin. */
export const requireAdmin = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) throw ApiError.unauthorized('Admin authentication required');
  req.admin = await authService.authenticateToken(token);
  next();
});
