import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { authenticateCustomerToken } from '../services/customer.service.js';

/** Guard for storefront account routes: requires a customer bearer token, loads req.customer. */
export const requireCustomer = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) throw ApiError.unauthorized('Please sign in to your account first');
  req.customer = await authenticateCustomerToken(token);
  next();
});
