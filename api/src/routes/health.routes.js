import { Router } from 'express';
import * as healthController from '../controllers/health.controller.js';

const router = Router();

router.get('/', healthController.live);
router.get('/live', healthController.live);
router.get('/ready', healthController.ready);
router.get('/detailed', healthController.detailed);

export default router;
