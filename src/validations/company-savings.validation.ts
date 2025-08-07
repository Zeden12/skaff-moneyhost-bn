import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

// Company savings validation schema
export const createSavingsSchema = z.object({
  amount: z.number().positive('Amount must be greater than 0'),
  description: z.string().optional(),
});

export const getSavingsHistorySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
});

// Company savings withdrawal validation schema
export const createSavingsWithdrawalSchema = z.object({
  agentUserId: z.string().min(1, 'Agent user ID is required'),
  amount: z.number().positive('Amount must be greater than 0'),
  description: z.string().optional(),
});

export const getWithdrawalRequestsSchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
  status: z.string().optional(),
});

export const rejectWithdrawalSchema = z.object({
  rejectionReason: z.string().min(1, 'Rejection reason is required'),
});

// Type exports
export type CreateSavingsInput = z.infer<typeof createSavingsSchema>;
export type GetSavingsHistoryInput = z.infer<typeof getSavingsHistorySchema>;
export type CreateSavingsWithdrawalInput = z.infer<typeof createSavingsWithdrawalSchema>;
export type GetWithdrawalRequestsInput = z.infer<typeof getWithdrawalRequestsSchema>;
export type RejectWithdrawalInput = z.infer<typeof rejectWithdrawalSchema>;

// Validation middleware exports
export const validateCreateSavings = validationMiddleware(createSavingsSchema);
export const validateGetSavingsHistory = validationMiddleware(getSavingsHistorySchema, 'query');
export const validateCreateSavingsWithdrawal = validationMiddleware(createSavingsWithdrawalSchema);
export const validateGetWithdrawalRequests = validationMiddleware(
  getWithdrawalRequestsSchema,
  'query'
);
export const validateRejectWithdrawal = validationMiddleware(rejectWithdrawalSchema);
