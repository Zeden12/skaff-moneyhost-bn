import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const createGlobalPeriodSchema = z
  .object({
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

    investmentStartDate: z
      .string()
      .datetime({ message: 'Investment start date must be a valid ISO date' }),

    investmentEndDate: z
      .string()
      .datetime({ message: 'Investment end date must be a valid ISO date' }),
  })
  .refine((data) => new Date(data.investmentEndDate) > new Date(data.investmentStartDate), {
    message: 'Investment end date must be after start date',
    path: ['investmentEndDate'],
  })
  .refine((data) => new Date(data.investmentStartDate) >= new Date(new Date().toDateString()), {
    message: 'Investment start date cannot be in the past (before today)',
    path: ['investmentStartDate'],
  });

export type CreateGlobalPeriodInput = z.infer<typeof createGlobalPeriodSchema>;

export const updateGlobalPeriodSchema = z
  .object({
    title: z.string().max(200, { message: 'Title cannot exceed 200 characters' }).trim().optional(),

    description: z
      .string()
      .max(1000, { message: 'Description cannot exceed 1000 characters' })
      .trim()
      .optional(),

    investmentStartDate: z
      .string()
      .datetime({ message: 'Investment start date must be a valid ISO date' })
      .optional(),

    investmentEndDate: z
      .string()
      .datetime({ message: 'Investment end date must be a valid ISO date' })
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

export type UpdateGlobalPeriodInput = z.infer<typeof updateGlobalPeriodSchema>;

export const globalPeriodParamsSchema = z.object({
  periodId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid global period ID format' }),
});

export type GlobalPeriodParamsInput = z.infer<typeof globalPeriodParamsSchema>;

export const globalPeriodQuerySchema = z.object({
  status: z.enum(['upcoming', 'active', 'closed', 'matured', 'paid_out']).optional(),
  isActive: z.string().optional(),
});

export type GlobalPeriodQueryInput = z.infer<typeof globalPeriodQuerySchema>;

// Create validation middleware functions
export const validateCreateGlobalPeriod = validationMiddleware(createGlobalPeriodSchema);
export const validateUpdateGlobalPeriod = validationMiddleware(updateGlobalPeriodSchema);
export const validateGlobalPeriodQuery = validationMiddleware(globalPeriodQuerySchema, 'query');
