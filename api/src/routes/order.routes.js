import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';

const router = Router();

router.get('/', orderController.list);
router.get('/:id', orderController.get);
router.patch('/:id', orderController.update);

export default router;
