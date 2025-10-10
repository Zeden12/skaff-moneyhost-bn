import Deposit, { IDeposit } from '../models/deposit.model';
import User from '../models/user.model';
import Agent from '../models/agent.model';
import Company from '../models/company.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

interface CreateDepositInput {
  userId?: string;
  companyId?: string;
  agentUserId: string; // This is the User ID of the agent (not Agent table ID)
  amount: number;
}

interface ApproveDepositInput {
  depositId: string;
  agentUserId: string; // This is the User ID of the agent
}

export default class DepositService {
  public static async createDeposit({
    userId,
    companyId,
    agentUserId,
    amount,
  }: CreateDepositInput): Promise<IDeposit> {
    if ((!userId && !companyId) || !agentUserId || !amount || amount <= 0) {
      throw new ValidationError('Invalid deposit data');
    }

    if (userId && companyId) {
      throw new ValidationError('Cannot have both userId and companyId');
    }

    // Verify the depositor exists
    if (userId) {
      const user = await User.findById(userId);
      if (!user) {
        throw new NotFoundError('User not found');
      }
    } else if (companyId) {
      const company = await Company.findById(companyId);
      if (!company) {
        throw new NotFoundError('Company not found');
      }
    }

    // Verify agent exists and has agent role
    const agentUser = await User.findById(agentUserId);
    if (!agentUser || agentUser.role !== 'agent') {
      throw new NotFoundError('Agent not found or invalid role');
    }

    const depositData: any = {
      agentUserId,
      amount,
      status: 'pending',
    };

    if (userId) {
      depositData.userId = userId;
    } else {
      depositData.companyId = companyId;
    }

    const deposit = await Deposit.create(depositData);
    return deposit;
  }

  public static async approveDeposit({
    depositId,
    agentUserId,
  }: ApproveDepositInput): Promise<IDeposit> {
    const deposit = await Deposit.findById(depositId);
    if (!deposit) throw new NotFoundError('Deposit not found');

    // Check if the agent is authorized to approve this deposit
    if (!deposit.agentUserId.equals(agentUserId))
      throw new ForbiddenError('Not authorized to approve this deposit');

    if (deposit.status !== 'pending')
      throw new ValidationError(`Deposit is not pending (status: ${deposit.status})`);

    // Start transaction to credit user's wallet
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Handle user or company deposit approval
      if (deposit.userId) {
        const userWallet = await Wallet.findOne({
          ownerType: 'user',
          ownerId: deposit.userId,
        }).session(session);
        if (!userWallet) throw new NotFoundError('User wallet not found');
        userWallet.balance += deposit.amount;
        await userWallet.save({ session });
      } else if (deposit.companyId) {
        const companyWallet = await Wallet.findOne({
          ownerType: 'company',
          ownerId: deposit.companyId,
        }).session(session);
        if (!companyWallet) throw new NotFoundError('Company wallet not found');
        companyWallet.balance += deposit.amount;
        await companyWallet.save({ session });
      }
      // Update deposit status
      deposit.status = 'approved';
      deposit.approvedAt = new Date();
      await deposit.save({ session });
      await session.commitTransaction();
      return deposit;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  // Helper method to get agent business info by User ID
  public static async getAgentBusinessInfo(agentUserId: string) {
    const agentInfo = await Agent.findOne({ user: agentUserId });
    return agentInfo;
  }
  /**
   * Get pending deposits for a specific user or company
   */
  public static async getUserPendingDeposits(
    userId?: string,
    companyId?: string,
    page: number = 1,
    limit: number = 10
  ): Promise<{ deposits: IDeposit[]; total: number; page: number; totalPages: number }> {
    const skip = (page - 1) * limit;
    const query: any = { status: 'pending' };
    
    if (userId) {
      query.userId = userId;
    } else if (companyId) {
      query.companyId = companyId;
    }
    
    const deposits = await Deposit.find(query)
      .populate('userId companyId agentUserId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    const total = await Deposit.countDocuments(query);
    return { deposits, total, page, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Get pending deposits for a specific agent
   */
  public static async getAgentPendingDeposits(
    agentUserId: string,
    page: number = 1,
    limit: number = 10
  ): Promise<{ deposits: IDeposit[]; total: number; page: number; totalPages: number }> {
    const skip = (page - 1) * limit;
    const query = { agentUserId, status: 'pending' };
    const deposits = await Deposit.find(query)
      .populate('userId companyId agentUserId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    const total = await Deposit.countDocuments(query);
    return { deposits, total, page, totalPages: Math.ceil(total / limit) };
  }
}
