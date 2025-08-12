import express from 'express';
import CompanySavingsWithdrawalController from '../controllers/company-savings-withdrawal.controller';
import { protectCompany } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';
import {
  validateCreateSavings,
  validateGetSavingsHistory,
} from '../validations/company-savings.validation';

const router = express.Router();

// Company routes (require company authentication)
router.post(
  '/',
  protectCompany,
  validateCreateSavings,
  requireOTP('company-savings'),
  CompanySavingsWithdrawalController.withdrawFromSavings
);
router.get(
  '/history',
  protectCompany,
  validateGetSavingsHistory,
  CompanySavingsWithdrawalController.getWithdrawalHistory
);

export default router;
