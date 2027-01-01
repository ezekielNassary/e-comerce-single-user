import { asyncHandler } from '../utils/asyncHandler.js';
import * as orderService from '../services/order.service.js';

/* --------------------------------- admin ---------------------------------- */

/** GET /api/v1/orders — paginated list with search + status filter. */
export const list = asyncHandler(async (req, res) => {
  res.json(await orderService.listOrders(req.query));
});

/** GET /api/v1/orders/:id — full order with customer, shipping and items. */
export const get = asyncHandler(async (req, res) => {
  res.json(await orderService.getOrder(req.params.id));
});

/** PATCH /api/v1/orders/:id — status / payment status updates. */
export const update = asyncHandler(async (req, res) => {
  res.json(await orderService.updateOrder(req.params.id, req.body || {}));
});

/* ------------------------------- storefront -------------------------------- */

/** POST /api/v1/storefront/orders — checkout for the signed-in customer. */
export const create = asyncHandler(async (req, res) => {
  const result = await orderService.createOrder(req.customer.id, req.body || {});
  res.status(201).json(result);
});

/** GET /api/v1/account/orders — the signed-in customer's orders. */
export const listMine = asyncHandler(async (req, res) => {
  res.json(await orderService.listCustomerOrders(req.customer.id, req.query));
});

/** GET /api/v1/account/orders/:id — one of the signed-in customer's orders. */
export const getMine = asyncHandler(async (req, res) => {
  res.json(await orderService.getCustomerOrder(req.customer.id, req.params.id));
});
