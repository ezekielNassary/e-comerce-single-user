import { Router } from 'express';
import * as customerController from '../controllers/customer.controller.js';

const router = Router();

router.get('/', customerController.list);
router.get('/:id', customerController.get);

export default router;
