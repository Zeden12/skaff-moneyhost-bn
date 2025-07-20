import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const createDepositSchema = z.object({
  agentUserId: z.string().min(1, 'agentUserId is required'),
  amount: z.number().positive('amount must be greater than 0'),
});

export const createWithdrawalSchema = z.object({
  agentUserId: z.string().min(1, 'agentUserId is required'),
  amount: z.number().positive('amount must be greater than 0'),
});

export const agentTransactionsQuerySchema = z.object({
  startDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
    message: 'startDate must be a valid date string',
  }),
  endDate: z.string().refine((date) => !isNaN(Date.parse(date)), {
    message: 'endDate must be a valid date string',
  }),
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
});

export type DepositInput = z.infer<typeof createDepositSchema>;
export type WithdrawalInput = z.infer<typeof createWithdrawalSchema>;
export type AgentTransactionsQuery = z.infer<typeof agentTransactionsQuerySchema>;

export const validateDeposit = validationMiddleware(createDepositSchema);
export const validateWithdrawal = validationMiddleware(createWithdrawalSchema);
export const validateAgentTransactionsQuery = validationMiddleware(
  agentTransactionsQuerySchema,
  'query'
);
