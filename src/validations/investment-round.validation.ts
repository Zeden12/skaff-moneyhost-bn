import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const createInvestmentRoundSchema = z
  .object({
    companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),

    title: z
      .string()
      .min(1, { message: 'Title is required' })
      .max(200, { message: 'Title cannot exceed 200 characters' })
      .trim(),

    description: z
      .string()
      .max(1000, { message: 'Description cannot exceed 1000 characters' })
      .trim()
      .optional(),

    sharePrice: z
      .number()
      .min(0.01, { message: 'Share price must be at least 0.01' })
      .positive({ message: 'Share price must be positive' }),

    interestRate: z
      .number()
      .min(0, { message: 'Interest rate cannot be negative' })
      .max(100, { message: 'Interest rate cannot exceed 100%' }),

    investmentStartDate: z
      .string()
      .datetime({ message: 'Investment start date must be a valid ISO date' }),

    investmentEndDate: z
      .string()
      .datetime({ message: 'Investment end date must be a valid ISO date' }),

    totalShares: z
      .number()
      .int({ message: 'Total shares must be an integer' })
      .min(1, { message: 'Total shares must be at least 1' }),
  })
  .refine((data) => new Date(data.investmentEndDate) > new Date(data.investmentStartDate), {
    message: 'Investment end date must be after start date',
    path: ['investmentEndDate'],
  })
  .refine((data) => new Date(data.investmentStartDate) > new Date(), {
    message: 'Investment start date must be in the future',
    path: ['investmentStartDate'],
  });

export type CreateInvestmentRoundInput = z.infer<typeof createInvestmentRoundSchema>;

export const updateInvestmentRoundSchema = z
  .object({
    title: z.string().max(200, { message: 'Title cannot exceed 200 characters' }).trim().optional(),

    description: z
      .string()
      .max(1000, { message: 'Description cannot exceed 1000 characters' })
      .trim()
      .optional(),

    sharePrice: z
      .number()
      .min(0.01, { message: 'Share price must be at least 0.01' })
      .positive({ message: 'Share price must be positive' })
      .optional(),

    interestRate: z
      .number()
      .min(0, { message: 'Interest rate cannot be negative' })
      .max(100, { message: 'Interest rate cannot exceed 100%' })
      .optional(),

    investmentStartDate: z
      .string()
      .datetime({ message: 'Investment start date must be a valid ISO date' })
      .optional(),

    investmentEndDate: z
      .string()
      .datetime({ message: 'Investment end date must be a valid ISO date' })
      .optional(),

    totalShares: z
      .number()
      .int({ message: 'Total shares must be an integer' })
      .min(1, { message: 'Total shares must be at least 1' })
      .optional(),
  })
  .refine(
    (data) => {
      if (data.investmentStartDate && data.investmentEndDate) {
        return new Date(data.investmentEndDate) > new Date(data.investmentStartDate);
      }
      return true;
    },
    {
      message: 'Investment end date must be after start date',
      path: ['investmentEndDate'],
    }
  );

export type UpdateInvestmentRoundInput = z.infer<typeof updateInvestmentRoundSchema>;

export const investmentRoundParamsSchema = z.object({
  roundId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid investment round ID format' }),
});

export type InvestmentRoundParamsInput = z.infer<typeof investmentRoundParamsSchema>;

export const investmentRoundQuerySchema = z.object({
  companyId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' })
    .optional(),

  status: z.enum(['upcoming', 'active', 'closed', 'matured', 'paid_out']).optional(),

  includeStats: z.string().optional(),
});

export type InvestmentRoundQueryInput = z.infer<typeof investmentRoundQuerySchema>;

export const companyParamsSchema = z.object({
  companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),
});

export type CompanyParamsInput = z.infer<typeof companyParamsSchema>;

// Create validation middleware functions
export const validateCreateInvestmentRound = validationMiddleware(createInvestmentRoundSchema);
export const validateUpdateInvestmentRound = validationMiddleware(updateInvestmentRoundSchema);
export const validateInvestmentRoundQuery = validationMiddleware(
  investmentRoundQuerySchema,
  'query'
);
