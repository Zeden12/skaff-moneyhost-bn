import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const createDepositSchema = z.object({
  agentId: z.string().min(1, 'agentId is required'),
  amount: z.number().positive('amount must be greater than 0'),
});

export const createWithdrawalSchema = z.object({
  agentId: z.string().min(1, 'agentId is required'),
  amount: z.number().positive('amount must be greater than 0'),
});

export type DepositInput = z.infer<typeof createDepositSchema>;
export type WithdrawalInput = z.infer<typeof createWithdrawalSchema>;

export const validateDeposit = validationMiddleware(createDepositSchema);
export const validateWithdrawal = validationMiddleware(createWithdrawalSchema);
