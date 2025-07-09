import express from 'express';
import DepositController from '../controllers/deposit.controller';
import { protect } from '../middleware/auth.middleware';
import { validateDeposit } from '../validations/transfer.validation';

const router = express.Router();

// User creates a deposit request
router.post('/', protect, validateDeposit, DepositController.createDeposit);

// Agent approves the deposit (money goes directly to user)
router.post('/:id/approve', protect, DepositController.approveDeposit);

export default router;
