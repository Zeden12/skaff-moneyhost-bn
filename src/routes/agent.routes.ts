import express from 'express';
import AgentController from '../controllers/agent.controller';
import { validateAgentCreation } from '../validations/agent.validation';
import { protect } from '../middleware/auth.middleware';
import { isAdmin, isAgent } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';

const router = express.Router();

// POST /api/agents - Admin creates an agent
router.post('/', protect, isAdmin, validateAgentCreation, AgentController.createAgentByAdmin);
// GET /api/agents - Admin/User retrieves list of agents
router.get('/', protect, AgentController.getAllAgents);
// GET /api/agents/invite-details - Get agent invite details for auto-completion
router.get('/invite-details', AgentController.getAgentInviteDetails);
// GET /api/agents/dashboard - Agent gets their dashboard data
router.get('/dashboard', protect, isAgent, AgentController.getAgentDashboard);
// GET /api/agents/transaction-stats/:agentId - Get transaction statistics for a specific agent
router.get('/transaction-stats/:agentId', protect, AgentController.getAgentTransactionStats);
// GET /api/agents/me - Get current agent's details
router.get('/me', protect, isAgent, AgentController.getCurrentAgent);
// PUT /api/agents/:id - Admin updates an agent
router.put('/:id', protect, isAdmin, AgentController.updateAgentByAdmin);
// DELETE /api/agents/:id - Admin deletes an agent
router.delete('/:id', protect, isAdmin, requireOTP('delete-agent'), AgentController.deleteAgentByAdmin);

export default router;
