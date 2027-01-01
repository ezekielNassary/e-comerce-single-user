import { Router } from 'express';
import * as productController from '../controllers/product.controller.js';
import { uploadProductImages } from '../middlewares/upload.js';

const router = Router();

router.get('/', productController.list);
router.post('/', productController.create);

router.get('/:id', productController.get);
router.put('/:id', productController.update);
router.patch('/:id', productController.update);
router.delete('/:id', productController.remove);

// Multi-image upload (field name: images) + single-image operations
router.post('/:id/images', uploadProductImages, productController.uploadImages);
router.delete('/:id/images/:imageId', productController.deleteImage);
router.patch('/:id/images/:imageId/primary', productController.setPrimaryImage);

export default router;
