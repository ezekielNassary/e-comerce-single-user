import { asyncHandler } from '../utils/asyncHandler.js';
import * as productService from '../services/product.service.js';

/** GET /api/v1/products — paginated, searchable, sortable product list. */
export const list = asyncHandler(async (req, res) => {
  res.json(await productService.listProducts(req.query));
});

/** GET /api/v1/products/:id — full product with description + images. */
export const get = asyncHandler(async (req, res) => {
  res.json(await productService.getProduct(req.params.id));
});

/** POST /api/v1/products — create a draft or published product. */
export const create = asyncHandler(async (req, res) => {
  res.status(201).json(await productService.createProduct(req.body || {}));
});

/** PUT|PATCH /api/v1/products/:id — partial update (price, stock, status, category…). */
export const update = asyncHandler(async (req, res) => {
  res.json(await productService.updateProduct(req.params.id, req.body || {}));
});

/** DELETE /api/v1/products/:id — removes the product, its image rows and files. */
export const remove = asyncHandler(async (req, res) => {
  res.json(await productService.deleteProduct(req.params.id));
});

/** POST /api/v1/products/:id/images — multipart upload, field "images" (up to 8 files, 5 MB each). */
export const uploadImages = asyncHandler(async (req, res) => {
  const result = await productService.addProductImages(req.params.id, req.files || []);
  res.status(201).json(result);
});

/** DELETE /api/v1/products/:id/images/:imageId */
export const deleteImage = asyncHandler(async (req, res) => {
  res.json(await productService.deleteProductImage(req.params.id, req.params.imageId));
});

/** PATCH /api/v1/products/:id/images/:imageId/primary */
export const setPrimaryImage = asyncHandler(async (req, res) => {
  res.json(await productService.setPrimaryProductImage(req.params.id, req.params.imageId));
});
