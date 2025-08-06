import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const createInvestmentRoundSchema = z.object({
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

  totalShares: z
    .number()
    .int({ message: 'Total shares must be an integer' })
    .min(1, { message: 'Total shares must be at least 1' }),

  investmentOptions: z
    .array(
      z.object({
        duration: z
          .number()
          .int({ message: 'Duration must be an integer' })
          .refine((val) => [3, 6, 12, 24].includes(val), {
            message: 'Duration must be 3, 6, 12, or 24 months',
          }),
        interestRate: z
          .number()
          .min(0, { message: 'Interest rate cannot be negative' })
          .max(100, { message: 'Interest rate cannot exceed 100%' }),
        minInvestment: z
          .number()
          .min(1, { message: 'Minimum investment must be at least 1' })
          .positive({ message: 'Minimum investment must be positive' }),
        maxInvestment: z
          .number()
          .min(1, { message: 'Maximum investment must be at least 1' })
          .positive({ message: 'Maximum investment must be positive' })
          .optional(),
      })
    )
    .min(1, { message: 'At least one investment option is required' })
    .refine(
      (options) => {
        // Check for duplicate durations
        const durations = options.map((opt) => opt.duration);
        return new Set(durations).size === durations.length;
      },
      { message: 'Investment options cannot have duplicate durations' }
    )
    .refine(
      (options) => {
        // Check that maxInvestment >= minInvestment for each option
        return options.every((opt) => !opt.maxInvestment || opt.maxInvestment >= opt.minInvestment);
      },
      { message: 'Maximum investment cannot be less than minimum investment' }
    ),
});

export type CreateInvestmentRoundInput = z.infer<typeof createInvestmentRoundSchema>;

export const updateInvestmentRoundSchema = z.object({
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

  totalShares: z
    .number()
    .int({ message: 'Total shares must be an integer' })
    .min(1, { message: 'Total shares must be at least 1' })
    .optional(),

  investmentOptions: z
    .array(
      z.object({
        duration: z
          .number()
          .int({ message: 'Duration must be an integer' })
          .refine((val) => [3, 6, 12, 24].includes(val), {
            message: 'Duration must be 3, 6, 12, or 24 months',
          }),
        interestRate: z
          .number()
          .min(0, { message: 'Interest rate cannot be negative' })
          .max(100, { message: 'Interest rate cannot exceed 100%' }),
        minInvestment: z
          .number()
          .min(1, { message: 'Minimum investment must be at least 1' })
          .positive({ message: 'Minimum investment must be positive' }),
        maxInvestment: z
          .number()
          .min(1, { message: 'Maximum investment must be at least 1' })
          .positive({ message: 'Maximum investment must be positive' })
          .optional(),
      })
    )
    .min(1, { message: 'At least one investment option is required' })
    .refine(
      (options) => {
        // Check for duplicate durations
        const durations = options.map((opt) => opt.duration);
        return new Set(durations).size === durations.length;
      },
      { message: 'Investment options cannot have duplicate durations' }
    )
    .refine(
      (options) => {
        // Check that maxInvestment >= minInvestment for each option
        return options.every((opt) => !opt.maxInvestment || opt.maxInvestment >= opt.minInvestment);
      },
      { message: 'Maximum investment cannot be less than minimum investment' }
    )
    .optional(),

  status: z.enum(['upcoming', 'active', 'closed', 'matured', 'paid_out']).optional(),
});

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
