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
        res.status(200).json({ success: true, data: agents, message: 'Agents fetched successfully' });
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
}
