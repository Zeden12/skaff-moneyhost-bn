import { Request, Response } from 'express';
import AgentService, { IAgentCreationData } from '../services/agent.service';

export default class AgentController {
  public static async createAgentByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { branchName, location, phone, email } = req.body as IAgentCreationData;
      const agent = await AgentService.createAgentByAdmin({ branchName, location, phone, email });
      res
        .status(201)
        .json({ success: true, data: agent, message: 'Agent created and invitation sent.' });
    } catch (error) {
      res
        .status(500)
        .json({
          success: false,
          message: 'Failed to create agent',
          error: (error as Error).message,
        });
    }
  }
}
