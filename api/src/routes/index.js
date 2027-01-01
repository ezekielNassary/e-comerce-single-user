import { Router } from 'express';
import { status } from '../controllers/status.controller.js';
import { notFound } from '../middlewares/error.js';
import productRoutes from './product.routes.js';
import categoryRoutes from './category.routes.js';

const router = Router();

router.get('/status', status);

router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);

// Any unmatched /api/v1/* path answers with the JSON 404 envelope.
router.use((req, res, next) => notFound(req, res, next));

export default router;
