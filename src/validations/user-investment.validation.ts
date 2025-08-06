import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const purchaseSharesSchema = z.object({
  companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),

  investmentDuration: z
    .number()
    .int({ message: 'Investment duration must be an integer' })
    .refine((val) => [3, 6, 12, 24].includes(val), {
      message: 'Investment duration must be 3, 6, 12, or 24 months',
    }),

  investmentAmount: z
    .number()
    .min(1, { message: 'Investment amount must be at least 1' })
    .positive({ message: 'Investment amount must be positive' }),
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
