import express from 'express';
import AgentController from '../controllers/agent.controller';
import { validateAgentCreation } from '../validations/agent.validation';
import { protect } from '../middleware/auth.middleware';
import { isAdmin } from '../middleware/auth.middleware';

const router = express.Router();

// POST /api/agents - Admin creates an agent
// POST /api/agents - Admin creates an agent
router.post('/', protect, isAdmin, validateAgentCreation, AgentController.createAgentByAdmin);
// GET /api/agent - User retrieves list of agents
router.get('/', protect, AgentController.getAllAgents);

export default router;
