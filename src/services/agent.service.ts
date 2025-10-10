import Agent, { IAgent } from '../models/agent.model';
import Deposit from '../models/deposit.model';
import Withdrawal from '../models/withdrawal.model';
import User from '../models/user.model';
import emailService from '../utils/email.utils';
import config from '../config/env.config';
import crypto from 'crypto';
import mongoose from 'mongoose';

export interface IAgentCreationData {
  branchName: string;
  location: string;
  phone: string;
  email: string;
}

export interface IAgentDashboard {
  totalDeposits: number;
  totalWithdrawals: number;
  usersServed: number;
}

export interface IAgentStats {
  totalAgents: number;
  registeredAgents: number;
  pendingInvitations: number;
  expiredInvitations: number;
}

export interface IAgentTransactionStats {
  totalDepositsProcessed: number;
  totalWithdrawalsProcessed: number;
  depositsApproved: number;
  withdrawalsApproved: number;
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
      status: 'invited',
      inviteToken,
      inviteTokenExpires,
    });

    const registrationLink = `${config.clientUrl}/register-agent?agentId=${agent._id}&token=${inviteToken}`;
    await emailService.sendAgentInviteEmail(email, registrationLink);
    return agent;
  }

  /**
   * Validate agent invite token and return agent details
   */
  public static async validateAgentInvite(agentId: string, token: string): Promise<IAgent> {
    const agent = await Agent.findById(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }

    if (agent.status !== 'invited') {
      throw new Error('Agent invitation has already been used or is invalid');
    }

    if (!agent.inviteToken || agent.inviteToken !== token) {
      throw new Error('Invalid invite token');
    }

    if (!agent.inviteTokenExpires || agent.inviteTokenExpires < new Date()) {
      throw new Error('Invite token has expired');
    }

    return agent;
  }
  
  /**
   * Retrieve list of active agents (not banned) with user field populated
   */
  public static async getAllAgents(): Promise<IAgent[]> {
    return Agent.find({ 
      isBanned: false, 
      user: { $ne: null } // Only return agents with associated user accounts
    }).populate('user', '_id email firstName lastName');
  }

  /**
   * Get dashboard data for an agent
   */
  public static async getAgentDashboard(agentUserId: mongoose.Types.ObjectId): Promise<IAgentDashboard> {
    // Get total deposits (approved only)
    const totalDepositsResult = await Deposit.aggregate([
      { 
        $match: { 
          agentUserId: agentUserId,
          status: 'approved'
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);
    const totalDeposits = totalDepositsResult.length > 0 ? totalDepositsResult[0].total : 0;

    // Get total withdrawals (completed only)
    const totalWithdrawalsResult = await Withdrawal.aggregate([
      { 
        $match: { 
          agentUserId: agentUserId,
          status: 'completed'
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' }
        }
      }
    ]);
    const totalWithdrawals = totalWithdrawalsResult.length > 0 ? totalWithdrawalsResult[0].total : 0;

    // Get unique users served (from both deposits and withdrawals)
    const uniqueUsersFromDeposits = await Deposit.distinct('userId', { 
      agentUserId: agentUserId,
      userId: { $exists: true, $ne: null }
    });
    
    const uniqueUsersFromWithdrawals = await Withdrawal.distinct('userId', { 
      agentUserId: agentUserId,
      userId: { $exists: true, $ne: null }
    });

    const uniqueCompaniesFromDeposits = await Deposit.distinct('companyId', { 
      agentUserId: agentUserId,
      companyId: { $exists: true, $ne: null }
    });
    
    const uniqueCompaniesFromWithdrawals = await Withdrawal.distinct('companyId', { 
      agentUserId: agentUserId,
      companyId: { $exists: true, $ne: null }
    });

    // Combine all unique users and companies
    const allUniqueUsers = new Set([
      ...uniqueUsersFromDeposits.map(id => id.toString()),
      ...uniqueUsersFromWithdrawals.map(id => id.toString())
    ]);
    
    const allUniqueCompanies = new Set([
      ...uniqueCompaniesFromDeposits.map(id => id.toString()),
      ...uniqueCompaniesFromWithdrawals.map(id => id.toString())
    ]);

    const usersServed = allUniqueUsers.size + allUniqueCompanies.size;

    // Update the usersServed count in the agent model
    await this.updateUsersServedCount(agentUserId, usersServed);

    return {
      totalDeposits,
      totalWithdrawals,
      usersServed
    };
  }

  /**
   * Update the usersServed count for an agent
   */
  public static async updateUsersServedCount(agentUserId: mongoose.Types.ObjectId, count: number): Promise<void> {
    const agent = await Agent.findOne({ user: agentUserId });
    if (agent) {
      agent.usersServed = count;
      await agent.save();
    }
  }

  /**
   * Get agent registration statistics
   */
  public static async getAgentStats(): Promise<IAgentStats> {
    const now = new Date();

    // Get all counts in parallel
    const [
      totalAgents,
      registeredAgents,
      pendingInvitations,
      expiredInvitations
    ] = await Promise.all([
      // Total agents (all time)
      Agent.countDocuments({}),

      // Registered agents
      Agent.countDocuments({ status: 'registered' }),

      // Pending invitations (invited but not expired)
      Agent.countDocuments({
        status: 'invited',
        inviteTokenExpires: { $gt: now }
      }),

      // Expired invitations (invited but expired)
      Agent.countDocuments({
        status: 'invited',
        inviteTokenExpires: { $lt: now }
      })
    ]);

    return {
      totalAgents,
      registeredAgents,
      pendingInvitations,
      expiredInvitations
    };
  }

  /**
   * Get detailed transaction statistics for a specific agent
   */
  public static async getAgentTransactionStats(agentUserId: mongoose.Types.ObjectId): Promise<IAgentTransactionStats> {
    // Get deposit statistics (approved deposits)
    const depositStats = await Deposit.aggregate([
      {
        $match: {
          agentUserId: agentUserId,
          status: 'approved'
        }
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Get withdrawal statistics (completed withdrawals)
    const withdrawalStats = await Withdrawal.aggregate([
      {
        $match: {
          agentUserId: agentUserId,
          status: 'completed'
        }
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    const depositsResult = depositStats.length > 0 ? depositStats[0] : { totalAmount: 0, count: 0 };
    const withdrawalsResult = withdrawalStats.length > 0 ? withdrawalStats[0] : { totalAmount: 0, count: 0 };

    return {
      totalDepositsProcessed: depositsResult.totalAmount,
      totalWithdrawalsProcessed: withdrawalsResult.totalAmount,
      depositsApproved: depositsResult.count,
      withdrawalsApproved: withdrawalsResult.count
    };
  }


  /**
   * Find agent by user ID
   */
  public static async findAgentByUserId(userId: string | mongoose.Types.ObjectId): Promise<IAgent | null> {
    return Agent.findOne({ user: userId });
  }
}
