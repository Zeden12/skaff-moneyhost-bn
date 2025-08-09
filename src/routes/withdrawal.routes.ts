import express from 'express';
import WithdrawalController from '../controllers/withdrawal.controller';
import { protect, isUser, isAdmin, isAgent } from '../middleware/auth.middleware';
import { requireOTPForAmount } from '../middleware/otp.middleware';
import {
  validateWithdrawal,
  validateAgentTransactionsQuery,
} from '../validations/transfer.validation';

const router = express.Router();

// User creates a withdrawal request
router.post(
  '/',
  protect,
  isUser,
  validateWithdrawal,
  requireOTPForAmount('withdrawal', 'amount', 50),
  WithdrawalController.createWithdrawal
);

// Agent approves the withdrawal (first step)
router.post('/:id/approve-agent', protect, isAgent, WithdrawalController.approveWithdrawalByAgent);

// Admin approves the withdrawal (second step)
router.post('/:id/approve-admin', protect, isAdmin, WithdrawalController.approveWithdrawalByAdmin);

// Admin approves the withdrawal (second step)
router.post('/:id/approve-admin', protect, WithdrawalController.approveWithdrawalByAdmin);

// User confirms receipt (final step)
router.post('/:id/confirm-receipt', protect, WithdrawalController.confirmWithdrawalReceipt);

// Reject withdrawal (can be done by either agent or user)
router.post('/:id/reject', protect, WithdrawalController.rejectWithdrawal);

// Get user's withdrawals
router.get('/user', protect, WithdrawalController.getUserWithdrawals);

// Get agent's withdrawals
router.get('/agent', protect, isAgent, WithdrawalController.getAgentWithdrawals);

// Get all agents for frontend dropdowns
router.get('/agents', protect, WithdrawalController.getAllAgents);

// Admin endpoint to get agent's deposits and withdrawals within a timeframe
router.get(
  '/admin/agent/:agentUserId/transactions',
  protect,
  isAdmin,
  validateAgentTransactionsQuery,
  WithdrawalController.getAgentTransactions
);

export default router;
