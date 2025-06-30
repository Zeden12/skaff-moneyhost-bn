import Agent, { IAgent } from '../models/agent.model';
import emailService from '../utils/email.utils';

export interface IAgentCreationData {
  branchName: string;
  location: string;
  phone: string;
  email: string;
}

export default class AgentService {
  public static async createAgentByAdmin(data: IAgentCreationData): Promise<IAgent> {
    const { branchName, location, phone, email } = data;
    const agent = await Agent.create({ branchName, location, phone, email });
    const registrationLink = `https://your-app.com/register-agent?agentId=${agent._id}`;
    await emailService.sendAgentInviteEmail(email, registrationLink);
    return agent;
  }
}
