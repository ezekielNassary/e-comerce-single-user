import { asyncHandler } from '../utils/asyncHandler.js';
import * as productService from '../services/product.service.js';

/** GET /api/v1/products — paginated, searchable, sortable product list. */
export const list = asyncHandler(async (req, res) => {
  const result = await productService.listProducts(req.query);
  res.json(result);
});
