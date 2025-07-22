import { Router } from 'express';
import LogController from '../controllers/log.controller';
import { isAdmin, protect } from '../middleware/auth.middleware';

const router = Router();

// Get all logs with filtering and pagination
router.get('/', protect, isAdmin, LogController.getLogs);

// Get a single log by ID
router.get('/:id', protect, isAdmin, LogController.getLogById);

export default router;
