import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const createTransactionSchema = z.object({
  receiverProfileShareId: z.string().min(1, 'Receiver profile share ID is required'),
  amount: z
    .number()
    .positive('Amount must be greater than 0')
    .max(1000000, 'Amount cannot exceed 1,000,000'),
  description: z.string().max(500, 'Description cannot exceed 500 characters').optional(),
  isVip: z.boolean().optional().default(false),
});

export const transactionHistoryQuerySchema = z.object({
  status: z.enum(['pending', 'completed', 'failed']).optional(),
  startDate: z
    .string()
    .refine((date) => !isNaN(Date.parse(date)), {
      message: 'startDate must be a valid date string',
    })
    .optional(),
  endDate: z
    .string()
    .refine((date) => !isNaN(Date.parse(date)), {
      message: 'endDate must be a valid date string',
    })
    .optional(),
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type TransactionHistoryQuery = z.infer<typeof transactionHistoryQuerySchema>;

export const validateCreateTransaction = validationMiddleware(createTransactionSchema);
export const validateTransactionHistoryQuery = validationMiddleware(
  transactionHistoryQuerySchema,
  'query'
);
