import { Router } from 'express';
import { UserInvestmentController } from '../controllers/user-investment.controller';
import { protect } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';
import {
  validatePurchaseShares,
  validateGetUserInvestmentsQuery,
  validateCalculateReturnsQuery,
} from '../validations/user-investment.validation';

const router = Router();

// User investment operations (All require authentication)

// Purchase shares in a company
router.post(
  '/purchase',
  protect,
  validatePurchaseShares,
  requireOTP('investment'),
  UserInvestmentController.purchaseShares
);

// Get current investment opportunities
router.get('/opportunities', protect, UserInvestmentController.getInvestmentOpportunities);

// Calculate potential returns before investing
router.get(
  '/calculate-returns',
  protect,
  validateCalculateReturnsQuery,
  UserInvestmentController.calculatePotentialReturns
);

// Get user's investment portfolio
router.get(
  '/my-investments',
  protect,
  validateGetUserInvestmentsQuery,
  UserInvestmentController.getUserInvestments
);

// Get user's investment summary
router.get('/my-summary', protect, UserInvestmentController.getUserInvestmentSummary);

// NEW: Get specific investment details with payout history
router.get('/details/:investmentId', protect, UserInvestmentController.getInvestmentDetails);

// NEW: Request capital withdrawal for an investment
router.post(
  '/capital-withdrawal/:investmentId',
  protect,
  requireOTP('withdrawal'),
  UserInvestmentController.requestCapitalWithdrawal
);

// Get specific investment details (legacy route)
router.get('/:investmentId', protect, UserInvestmentController.getInvestmentById);

export default router;
