import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import * as authService from '../services/auth.service.js';

/** POST /api/v1/auth/admin/login */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const result = await authService.loginAdmin({ email, password });
  res.json(result);
});

/** GET /api/v1/auth/admin/me — requires a valid bearer token. */
export const me = (req, res) => {
  res.json({ user: authService.publicAdmin(req.admin) });
};

/** POST /api/v1/auth/admin/logout — tokens are stateless; client discards it. */
export const logout = (req, res) => {
  res.json({ ok: true });
};

/** GET /api/v1/auth/admin/csrf — placeholder not used; keep auth surface explicit. */
export const methodNotAllowed = (req, res, next) => {
  next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed on this auth route'));
};
