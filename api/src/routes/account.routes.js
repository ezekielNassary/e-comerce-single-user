import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';

// Mounted under /account with requireCustomer (see routes/index.js).
const router = Router();

router.get('/orders', orderController.listMine);
router.get('/orders/:id', orderController.getMine);

export default router;
