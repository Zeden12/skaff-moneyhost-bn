import { z } from 'zod';
import { validationMiddleware } from '../utils/validation.utils';

export const agentCreationSchema = z.object({
  branchName: z.string().min(2, { message: 'Branch name must be at least 2 characters' }),
  location: z.string().min(2, { message: 'Location must be at least 2 characters' }),
  phone: z.string().min(7, { message: 'Phone must be at least 7 digits' }),
  email: z.string().email({ message: 'Invalid email address' }),
});

export type AgentCreationInput = z.infer<typeof agentCreationSchema>;

export const validateAgentCreation = validationMiddleware(agentCreationSchema);
