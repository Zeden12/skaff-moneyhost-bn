import express from 'express';
import CompanySavingsWithdrawalController from '../controllers/company-savings-withdrawal.controller';
import { protect, isAdmin, protectCompany } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';
import {
  validateCreateSavings,
  validateGetSavingsHistory,
} from '../validations/company-savings.validation';

const router = express.Router();

// Company routes (require company authentication)
router.post(
  '/request',
  protect,
  protectCompany,
  validateCreateSavings,
  requireOTP('company-savings'),
  CompanySavingsWithdrawalController.createWithdrawalRequest
);
router.get(
  '/history',
  protect,
  protectCompany,
  validateGetSavingsHistory,
  CompanySavingsWithdrawalController.getCompanyWithdrawalHistory
);
router.get(
  '/pending',
  protect,
  protectCompany,
  CompanySavingsWithdrawalController.getCompanyPendingWithdrawals
);

// Admin routes (require admin authentication)
router.get(
  '/admin/requests',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.getWithdrawalRequests
);
router.put(
  '/admin/requests/:withdrawalId/approve',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.approveWithdrawal
);
router.put(
  '/admin/requests/:withdrawalId/reject',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.rejectWithdrawal
);
router.get(
  '/admin/requests/:withdrawalId',
  protect,
  isAdmin,
  CompanySavingsWithdrawalController.getWithdrawalById
);

export default router;
