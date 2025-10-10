import express from 'express';
import DepositController from '../controllers/deposit.controller';
import { protect, isAgent } from '../middleware/auth.middleware';
import { validateDeposit } from '../validations/transfer.validation';
import { requireOTP } from '../middleware/otp.middleware';

const router = express.Router();

// User creates a deposit request
router.post('/', protect, validateDeposit, DepositController.createDeposit);

// Get pending deposits for logged-in user
router.get('/pending', protect, DepositController.getUserPendingDeposits);

// Agent approves the deposit (money goes directly to user)
router.post('/:id/approve', protect, requireOTP('general'), DepositController.approveDeposit);

// Get pending deposits for logged-in agent
router.get(
  '/agent/pending',
  protect,
  isAgent,
  DepositController.getAgentPendingDeposits
);

export default router;
