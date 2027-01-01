import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import * as adminModel from '../models/adminUser.model.js';
import { ApiError } from '../utils/ApiError.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BCRYPT_ROUNDS = 10;

export function publicAdmin(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

function signToken(admin) {
  return jwt.sign(
    { sub: admin.id, role: admin.role, scope: 'admin', email: admin.email },
    config.jwtSecret,
    { expiresIn: config.adminSessionTtl, issuer: 'ecom-api' },
  );
}

/** POST /api/v1/auth/admin/login — email + password → bearer token. */
export async function loginAdmin({ email, password } = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const plainPassword = String(password || '');

  if (!EMAIL_RE.test(normalizedEmail) || !plainPassword) {
    throw ApiError.validation('A valid email and password are required');
  }

  const admin = await adminModel.findByEmail(normalizedEmail);
  if (!admin || !admin.is_active) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  const valid = await bcrypt.compare(plainPassword, admin.password_hash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  return {
    token: signToken(admin),
    tokenType: 'Bearer',
    expiresIn: config.adminSessionTtl,
    user: publicAdmin(admin),
  };
}

/** Validate a bearer token and return the active admin row (or throw 401). */
export async function authenticateToken(token) {
  if (!token) throw ApiError.unauthorized('Admin authentication required');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { issuer: 'ecom-api' });
  } catch (err) {
    if (err && err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Your session has expired, please sign in again');
    }
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid session token, please sign in again');
  }

  if (payload.scope !== 'admin') {
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid session token, please sign in again');
  }

  const admin = await adminModel.findById(payload.sub);
  if (!admin || !admin.is_active) {
    throw ApiError.unauthorized('Admin account is no longer active');
  }
  return admin;
}
