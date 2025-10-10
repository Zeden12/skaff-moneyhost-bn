import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

// VIP request creation schema
export const createVIPRequestSchema = z.object({
  receiverProfileShareId: z.string().trim().min(1, 'Recipient profile share ID is required'),
  amount: z.number().positive('Amount must be greater than 0'),
  note: z.string().trim().max(500, 'Note cannot exceed 500 characters').optional(),
});

// VIP request approval schema
export const approveVIPRequestSchema = z.object({
  adminNotes: z.string().trim().max(500, 'Admin notes cannot exceed 500 characters').optional(),
});

// VIP request rejection schema
export const rejectVIPRequestSchema = z.object({
  adminNotes: z
    .string()
    .trim()
    .min(1, 'Rejection reason is required')
    .max(500, 'Admin notes cannot exceed 500 characters'),
});

// Query schema for listing VIP requests
export const vipRequestQuerySchema = z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('10'),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});

// Type exports
export type CreateVIPRequestInput = z.infer<typeof createVIPRequestSchema>;
export type ApproveVIPRequestInput = z.infer<typeof approveVIPRequestSchema>;
export type RejectVIPRequestInput = z.infer<typeof rejectVIPRequestSchema>;
export type VIPRequestQueryInput = z.infer<typeof vipRequestQuerySchema>;

// Validation middleware exports
export const validateCreateVIPRequest = validationMiddleware(createVIPRequestSchema);
export const validateApproveVIPRequest = validationMiddleware(approveVIPRequestSchema);
export const validateRejectVIPRequest = validationMiddleware(rejectVIPRequestSchema);
export const validateVIPRequestQuery = validationMiddleware(vipRequestQuerySchema, 'query');
