import express from 'express';
import LogController from '../controllers/log.controller';
import { protect } from '../middleware/auth.middleware';

const router = express.Router();

// All log routes require authentication and admin role
router.use(protect, (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Admin role required.',
    });
  }
  next();
});

// Get all logs with filtering and pagination
router.get('/', LogController.getLogs);

// Get logs for a specific entity
router.get('/entity/:entityId', LogController.getLogsByEntity);

// Get critical logs for admin dashboard
router.get('/critical', LogController.getCriticalLogs);

// Get activity summary
router.get('/activity-summary', LogController.getActivitySummary);

// Get deposit logs
router.get('/deposits', LogController.getDepositLogs);

// Get withdrawal logs
router.get('/withdrawals', LogController.getWithdrawalLogs);

export default router;
