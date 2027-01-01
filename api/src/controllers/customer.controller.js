import { asyncHandler } from '../utils/asyncHandler.js';
import * as customerService from '../services/customer.service.js';

/* ----------------------------- customer auth ------------------------------- */

/** POST /api/v1/auth/customer/register */
export const register = asyncHandler(async (req, res) => {
  res.status(201).json(await customerService.registerCustomer(req.body || {}));
});

/** POST /api/v1/auth/customer/login */
export const login = asyncHandler(async (req, res) => {
  res.json(await customerService.loginCustomer(req.body || {}));
});

/** GET /api/v1/auth/customer/me */
export const me = (req, res) => {
  res.json({ user: customerService.publicCustomer(req.customer) });
};

/** POST /api/v1/auth/customer/logout — stateless token; client discards it. */
export const logout = (req, res) => {
  res.json({ ok: true });
};

/* -------------------------------- admin ----------------------------------- */

/** GET /api/v1/customers — paginated customer list with order stats. */
export const list = asyncHandler(async (req, res) => {
  res.json(await customerService.listCustomers(req.query));
});

/** GET /api/v1/customers/:id — profile + recent orders. */
export const get = asyncHandler(async (req, res) => {
  res.json(await customerService.getCustomer(req.params.id));
});
