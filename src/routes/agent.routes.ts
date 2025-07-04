import express from 'express';
import AgentController from '../controllers/agent.controller';
import { validateAgentCreation } from '../validations/agent.validation';
import { protect } from '../middleware/auth.middleware';
import { isAdmin } from '../middleware/auth.middleware';

const router = express.Router();

// POST /api/agents - Admin creates an agent
router.post('/', protect, isAdmin, validateAgentCreation, AgentController.createAgentByAdmin);

export default router;
