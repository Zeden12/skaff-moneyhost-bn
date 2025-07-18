import { z } from 'zod';

// Schema for log query parameters
export const logQuerySchema = z.object({
  actionType: z.string().optional(),
  performedBy: z.string().email().optional(),
  target: z.string().email().optional(),
  role: z.enum(['ADMIN', 'USER', 'AGENT', 'COMPANY']).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
});

// Schema for creating a log
export const createLogSchema = z.object({
  actionType: z.string().min(1, 'Action type is required'),
  performedBy: z.object({
    email: z.string().email('Valid email is required'),
    role: z.enum(['ADMIN', 'USER', 'AGENT', 'COMPANY']),
  }),
  target: z.object({
    email: z.string().email().nullable(),
    role: z.enum(['ADMIN', 'USER', 'AGENT', 'COMPANY']),
    name: z.string().nullable(),
  }),
  message: z.string().min(1, 'Message is required'),
  details: z
    .union([z.record(z.any()), z.string()])
    .nullable()
    .optional(),
});

// Schema for log ID parameter
export const logIdSchema = z.object({
  id: z.string().min(1, 'Log ID is required'),
});

// Type definitions
export type LogQueryInput = z.infer<typeof logQuerySchema>;
export type CreateLogInput = z.infer<typeof createLogSchema>;
export type LogIdInput = z.infer<typeof logIdSchema>;
