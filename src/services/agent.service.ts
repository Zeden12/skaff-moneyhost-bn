import Agent, { IAgent } from '../models/agent.model';
import emailService from '../utils/email.utils';
import config from '../config/env.config';
import crypto from 'crypto';

export interface IAgentCreationData {
  branchName: string;
  location: string;
  phone: string;
  email: string;
}

export default class AgentService {
  public static async createAgentByAdmin(data: IAgentCreationData): Promise<IAgent> {
    const { branchName, location, phone, email } = data;
    // Generate invite token and expiry (5 days from now)
    const inviteToken = crypto.randomBytes(32).toString('hex');
    const inviteTokenExpires = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const agent = await Agent.create({
      branchName,
      location,
      phone,
      email,
      inviteToken,
      inviteTokenExpires,
    });

    const registrationLink = `${config.clientUrl}/register-agent?agentId=${agent._id}&token=${inviteToken}`;
    await emailService.sendAgentInviteEmail(email, registrationLink);
    return agent;
  }
  
  /**
   * Retrieve list of active agents (not banned)
   */
  public static async getAllAgents(): Promise<IAgent[]> {
    return Agent.find({ isBanned: false });
  }
}
