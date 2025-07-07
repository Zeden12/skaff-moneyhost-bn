import express from 'express';
import DepositController from '../controllers/deposit.controller';
import { protect } from '../middleware/auth.middleware';
import { validateDeposit } from '../validations/transfer.validation';

const router = express.Router();

// User creates a deposit request
router.post('/', protect, validateDeposit, DepositController.createDeposit);

// Agent confirms the deposit
router.post('/:id/agent-confirm', protect, DepositController.agentConfirmDeposit);

// User confirms the deposit
router.post('/:id/user-confirm', protect, DepositController.userConfirmDeposit);

export default router;
