import express from 'express';
import CompanySavingsWithdrawalController from '../controllers/company-savings-withdrawal.controller';
import { protect, protectCompany, isAdmin } from '../middleware/auth.middleware';
import {
  validateCreateSavingsWithdrawal,
  validateGetWithdrawalRequests,
  validateRejectWithdrawal,
} from '../validations/company-savings.validation';

const router = express.Router();

// Company routes (require company authentication)
router.post(
  '/',
  protectCompany,
  validateCreateSavingsWithdrawal,
  CompanySavingsWithdrawalController.createWithdrawalRequest
);
router.get(
  '/my-requests',
  protectCompany,
  CompanySavingsWithdrawalController.getCompanyWithdrawals
);

// Admin routes (require admin authentication)
router.get(
  '/pending',
  protect,
  isAdmin,
  validateGetWithdrawalRequests,
  CompanySavingsWithdrawalController.getWithdrawalRequests
);
router.post(
  '/:withdrawalId/approve',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.approveWithdrawal
);
router.post(
  '/:withdrawalId/process',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.processWithdrawal
);
router.post(
  '/:withdrawalId/reject',
  protect,
  isAdmin,
  validateRejectWithdrawal,
  CompanySavingsWithdrawalController.rejectWithdrawal
);
router.get(
  '/:withdrawalId',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.getWithdrawalById
);

export default router;
