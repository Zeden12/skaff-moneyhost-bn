import { z } from 'zod';

// Schema for log query parameters
export const logQuerySchema = z.object({
  entity: z.enum(['deposit', 'withdrawal', 'user', 'agent', 'auth', 'wallet', 'system']).optional(),
  level: z.enum(['info', 'warning', 'error', 'critical']).optional(),
  userId: z.string().optional(),
  adminId: z.string().optional(),
  agentId: z.string().optional(),
  action: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
});

// Schema for entity logs
export const entityLogSchema = z.object({
  entityId: z.string().min(1, 'Entity ID is required'),
  entity: z.enum(['deposit', 'withdrawal', 'user', 'agent', 'auth', 'wallet', 'system']).optional(),
});

// Schema for critical logs
export const criticalLogSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
});

// Schema for activity summary
export const activitySummarySchema = z.object({
  days: z.coerce.number().min(1).max(365).default(7),
});

// Schema for deposit/withdrawal logs
export const transactionLogSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
  userId: z.string().optional(),
  agentId: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

// Type definitions
export type LogQueryInput = z.infer<typeof logQuerySchema>;
export type EntityLogInput = z.infer<typeof entityLogSchema>;
export type CriticalLogInput = z.infer<typeof criticalLogSchema>;
export type ActivitySummaryInput = z.infer<typeof activitySummarySchema>;
export type TransactionLogInput = z.infer<typeof transactionLogSchema>;
