import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

// Company creation validation schema
export const createCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { message: 'Company name must be at least 2 characters long' })
    .max(100, { message: 'Company name must not exceed 100 characters' }),
  type: z
    .string()
    .trim()
    .min(2, { message: 'Company type must be at least 2 characters long' })
    .max(50, { message: 'Company type must not exceed 50 characters' }),
  location: z
    .string()
    .trim()
    .min(2, { message: 'Company location must be at least 2 characters long' })
    .max(100, { message: 'Company location must not exceed 100 characters' }),
  email: z.string().email({ message: 'Please provide a valid email address' }).toLowerCase(),
});

// Company update validation schema
export const updateCompanySchema = z.object({
  params: z.object({
    companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),
  }),
  name: z
    .string()
    .trim()
    .min(2, { message: 'Company name must be at least 2 characters long' })
    .max(100, { message: 'Company name must not exceed 100 characters' })
    .optional(),
  type: z
    .string()
    .trim()
    .min(2, { message: 'Company type must be at least 2 characters long' })
    .max(50, { message: 'Company type must not exceed 50 characters' })
    .optional(),
  location: z
    .string()
    .trim()
    .min(2, { message: 'Company location must be at least 2 characters long' })
    .max(100, { message: 'Company location must not exceed 100 characters' })
    .optional(),
  email: z
    .string()
    .email({ message: 'Please provide a valid email address' })
    .toLowerCase()
    .optional(),
});

// Company params schema
export const companyParamsSchema = z.object({
  params: z.object({
    companyId: z.string().regex(/^[0-9a-fA-F]{24}$/, { message: 'Invalid company ID format' }),
  }),
});

// Query validation for listing companies
export const getCompaniesQuerySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
  search: z.string().optional(),
  type: z.string().optional(),
  location: z.string().optional(),
});

// Type exports
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type CompanyParamsInput = z.infer<typeof companyParamsSchema>;
export type GetCompaniesQueryInput = z.infer<typeof getCompaniesQuerySchema>;

// Validation middleware exports
export const validateCreateCompany = validationMiddleware(createCompanySchema);
export const validateUpdateCompany = validationMiddleware(updateCompanySchema);
export const validateCompanyParams = validationMiddleware(companyParamsSchema);
export const validateGetCompaniesQuery = validationMiddleware(getCompaniesQuerySchema);
