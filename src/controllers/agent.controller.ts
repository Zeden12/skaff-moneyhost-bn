import { Request, Response } from 'express';
import AgentService, { IAgentCreationData } from '../services/agent.service';
import LogUtils from '../utils/log.utils';

export default class AgentController {
  public static async createAgentByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { branchName, location, phone, email } = req.body as IAgentCreationData;
      const agent = await AgentService.createAgentByAdmin({ branchName, location, phone, email });

      // Log agent creation action
      // if (req.user) {
      //   try {
      //     await LogUtils.logAction(
      //       'Agent Created',
      //       req.user.email,
      //       'ADMIN',
      //       email,
      //       'AGENT',
      //       branchName,
      //       `Admin ${req.user.email} created agent ${email} for branch ${branchName}`,
      //       {
      //         branchName,
      //         location,
      //         phone,
      //         createdAt: new Date(),
      //         createdBy: req.user.email,
      //         ipAddress: req.ip,
      //         userAgent: req.get('User-Agent'),
      //       }
      //     );
      //   } catch (logError) {
      //     console.error('Failed to log agent creation:', logError);
      //   }
      // }

      res
        .status(201)
        .json({ success: true, data: agent, message: 'Agent created and invitation sent.' });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Failed to create agent',
        error: (error as Error).message,
      });
    }
  }
    
    /**
     * GET /api/agent - List all active agents
     */
    public static async getAllAgents(req: Request, res: Response): Promise<void> {
      try {
        const agents = await AgentService.getAllAgents();
        
        // Format agents for frontend dropdown usage
        const formattedAgents = agents.map((agent: any) => ({
          _id: agent._id.toString(),
          branchName: agent.branchName,
          email: agent.email,
          user: agent.user ? agent.user._id.toString() : null, // This is the actual User ID
          phone: agent.phone,
          location: agent.location,
          status: agent.status,
          isBanned: agent.isBanned
        }));
        
        res.status(200).json({ 
          success: true, 
          data: formattedAgents, 
          message: 'Agents fetched successfully' 
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: 'Failed to fetch agents',
          error: (error as Error).message,
        });
      }
    }

    /**
     * GET /api/agent/invite-details - Get agent invite details for auto-completion
     */
    public static async getAgentInviteDetails(req: Request, res: Response): Promise<void> {
      try {
        const { agentId, token } = req.query as { agentId: string; token: string };

        if (!agentId || !token) {
          res.status(400).json({ success: false, message: 'Missing agentId or token parameters' });
          return;
        }

        const agent = await AgentService.validateAgentInvite(agentId, token);

        const inviteDetails = {
          branchName: agent.branchName,
          location: agent.location,
          phone: agent.phone,
          email: agent.email,
        };

        res.status(200).json({
          success: true,
          data: inviteDetails,
          message: 'Agent invite details fetched successfully'
        });
      } catch (error) {
        res.status(400).json({
          success: false,
          message: 'Invalid invite token',
          error: (error as Error).message,
        });
      }
    }

    /**
     * GET /api/agents/dashboard - Get agent dashboard data
     */
    public static async getAgentDashboard(req: Request, res: Response): Promise<void> {
      try {
        if (!req.user) {
          res.status(401).json({ success: false, message: 'Unauthorized' });
          return;
        }

        const dashboardData = await AgentService.getAgentDashboard(req.user._id);
        res.status(200).json({ 
          success: true, 
          data: dashboardData, 
          message: 'Dashboard data fetched successfully' 
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: 'Failed to fetch dashboard data',
          error: (error as Error).message,
        });
      }
    }

    /**
     * GET /api/agent/transaction-stats/:agentId - Get transaction statistics for a specific agent
     */
    public static async getAgentTransactionStats(req: Request, res: Response): Promise<void> {
      try {
        const { agentId } = req.params;
        console.log('getAgentTransactionStats called with agentId:', agentId);

        if (!agentId) {
          res.status(400).json({ success: false, message: 'Agent ID is required' });
          return;
        }

        // Check if user is admin or the agent themselves
        if (!req.user) {
          console.log('No user found in request - unauthorized');
          res.status(401).json({ success: false, message: 'Unauthorized' });
          return;
        }
        console.log('Request user:', { id: req.user._id, role: req.user.role });

        // Find the agent document by user ID (since agentId param is actually a user ID from frontend)
        const agent = await AgentService.findAgentByUserId(agentId);
        console.log('Agent found:', agent ? { id: agent._id, user: agent.user, status: agent.status } : 'null');
        if (!agent) {
          res.status(404).json({ success: false, message: 'Agent not found' });
          return;
        }

        if (!agent.user) {
          console.log('Agent has no associated user account');
          res.status(400).json({ success: false, message: 'Agent has no associated user account' });
          return;
        }

        // Allow admin to view any agent's stats, or agent to view their own stats
        if (req.user.role !== 'admin' && req.user._id.toString() !== agentId) {
          console.log('Forbidden: user role:', req.user.role, 'requesting user:', req.user._id.toString(), 'target agent user:', agentId);
          res.status(403).json({ success: false, message: 'Forbidden: Can only view your own statistics' });
          return;
        }

        const stats = await AgentService.getAgentTransactionStats(agent.user);
        console.log('Transaction stats:', stats);
        res.status(200).json({
          success: true,
          data: stats,
          message: 'Agent transaction statistics fetched successfully'
        });
      } catch (error) {
        console.error('Error in getAgentTransactionStats:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to fetch agent transaction statistics',
          error: (error as Error).message,
        });
      }
    }
}
