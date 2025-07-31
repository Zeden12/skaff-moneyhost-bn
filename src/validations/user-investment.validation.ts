import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const purchaseSharesSchema = z.object({
  companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),

  sharesQuantity: z
    .number()
    .int({ message: 'Shares quantity must be an integer' })
    .min(1, { message: 'Minimum purchase is 1 share' })
    .max(10000, { message: 'Maximum purchase is 10,000 shares per transaction' }),
});

export type PurchaseSharesInput = z.infer<typeof purchaseSharesSchema>;

export const getUserInvestmentsQuerySchema = z.object({
  status: z.enum(['active', 'matured', 'paid_out', 'cancelled']).optional(),

  companyId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' })
    .optional(),

  globalPeriodId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid global period ID format' })
    .optional(),
});

export type GetUserInvestmentsQueryInput = z.infer<typeof getUserInvestmentsQuerySchema>;

export const investmentParamsSchema = z.object({
  investmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid investment ID format' }),
});

export type InvestmentParamsInput = z.infer<typeof investmentParamsSchema>;

export const calculateReturnsQuerySchema = z.object({
  companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),

  sharesQuantity: z
    .string()
    .regex(/^\d+$/, { message: 'Shares quantity must be a positive integer' }),
});

export type CalculateReturnsQueryInput = z.infer<typeof calculateReturnsQuerySchema>;

//validation middleware functions
export const validatePurchaseShares = validationMiddleware(purchaseSharesSchema);
export const validateGetUserInvestmentsQuery = validationMiddleware(
  getUserInvestmentsQuerySchema,
  'query'
);
export const validateCalculateReturnsQuery = validationMiddleware(
  calculateReturnsQuerySchema,
  'query'
);
