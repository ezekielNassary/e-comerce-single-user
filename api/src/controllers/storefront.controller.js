import { asyncHandler } from '../utils/asyncHandler.js';
import * as storefrontService from '../services/storefront.service.js';

/** GET /api/v1/storefront/products — published products only (public). */
export const listProducts = asyncHandler(async (req, res) => {
  res.json(await storefrontService.listPublishedProducts(req.query));
});

/** GET /api/v1/storefront/categories — active categories (public). */
export const listCategories = asyncHandler(async (req, res) => {
  res.json(await storefrontService.listStorefrontCategories());
});
