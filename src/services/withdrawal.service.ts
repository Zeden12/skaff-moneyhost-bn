import Withdrawal, { IWithdrawal } from '../models/withdrawal.model';
import Agent from '../models/agent.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

interface CreateWithdrawalInput {
  userId: string;
  agentId: string;
  amount: number;
}

interface ApproveWithdrawalInput {
  withdrawalId: string;
  approverId: string;
  approverRole: 'user' | 'agent';
}

export default class WithdrawalService {
  public static async createWithdrawal({
    userId,
    agentId,
    amount,
  }: CreateWithdrawalInput): Promise<IWithdrawal> {
    if (!userId || !agentId || !amount || amount <= 0) {
      throw new ValidationError('Invalid withdrawal data');
    }

    // Check if user has sufficient balance
    const userWallet = await Wallet.findOne({
      ownerType: 'user',
      ownerId: userId,
    });

    if (!userWallet) {
      throw new NotFoundError('User wallet not found');
    }

    if (userWallet.balance < amount) {
      throw new ValidationError('Insufficient balance for withdrawal');
    }

    // Verify agent exists
    const agent = await Agent.findById(agentId);
    if (!agent) {
      throw new NotFoundError('Agent not found');
    }

    const withdrawal = await Withdrawal.create({
      userId,
      agentId,
      amount,
      status: 'pending',
    });

    return withdrawal;
  }

  public static async approveWithdrawal({
    withdrawalId,
    approverId,
    approverRole,
  }: ApproveWithdrawalInput): Promise<IWithdrawal> {
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal not found');
    }

    // Check authorization based on role
    if (approverRole === 'agent') {
      const agent = await Agent.findById(withdrawal.agentId);
      if (!agent || !agent.user || !agent.user.equals(approverId)) {
        throw new ForbiddenError('Not authorized to approve this withdrawal');
      }

      if (withdrawal.status !== 'pending') {
        throw new ValidationError(
          `Withdrawal cannot be approved by agent at this stage (status: ${withdrawal.status})`
        );
      }

      withdrawal.status = 'agent_approved';
      withdrawal.agentApprovedAt = new Date();
    } else if (approverRole === 'user') {
      if (!withdrawal.userId.equals(approverId)) {
        throw new ForbiddenError('Not authorized to approve this withdrawal');
      }

      if (withdrawal.status !== 'agent_approved') {
        throw new ValidationError('Withdrawal must be approved by agent first');
      }

      withdrawal.status = 'user_approved';
      withdrawal.userApprovedAt = new Date();

      // Process the withdrawal - deduct money from user's wallet
      await this.processWithdrawal(withdrawal);
    } else {
      throw new ValidationError('Invalid approver role');
    }

    await withdrawal.save();
    return withdrawal;
  }

  private static async processWithdrawal(withdrawal: IWithdrawal): Promise<void> {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Find user's wallet
      const userWallet = await Wallet.findOne({
        ownerType: 'user',
        ownerId: withdrawal.userId,
      }).session(session);

      if (!userWallet) {
        throw new NotFoundError('User wallet not found');
      }

      // Check if user still has sufficient balance
      if (userWallet.balance < withdrawal.amount) {
        throw new ValidationError('Insufficient balance for withdrawal');
      }

      // Deduct money from user's wallet (money is NOT added to agent)
      userWallet.balance -= withdrawal.amount;
      await userWallet.save({ session });

      // Update withdrawal status to completed
      withdrawal.status = 'completed';
      withdrawal.completedAt = new Date();
      await withdrawal.save({ session });

      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  public static async rejectWithdrawal(
    withdrawalId: string,
    rejectorId: string,
    rejectorRole: 'user' | 'agent'
  ): Promise<IWithdrawal> {
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal not found');
    }

    // Check authorization
    if (rejectorRole === 'agent') {
      const agent = await Agent.findById(withdrawal.agentId);
      if (!agent || !agent.user || !agent.user.equals(rejectorId)) {
        throw new ForbiddenError('Not authorized to reject this withdrawal');
      }
    } else if (rejectorRole === 'user') {
      if (!withdrawal.userId.equals(rejectorId)) {
        throw new ForbiddenError('Not authorized to reject this withdrawal');
      }
    } else {
      throw new ValidationError('Invalid rejector role');
    }

    if (withdrawal.status === 'completed') {
      throw new ValidationError('Cannot reject a completed withdrawal');
    }

    withdrawal.status = 'rejected';
    await withdrawal.save();

    return withdrawal;
  }

  public static async getUserWithdrawals(userId: string, page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [withdrawals, total] = await Promise.all([
      Withdrawal.find({ userId })
        .populate('agentId', 'branchName location')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Withdrawal.countDocuments({ userId }),
    ]);

    return {
      success: true,
      data: withdrawals,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  public static async getAgentWithdrawals(agentId: string, page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [withdrawals, total] = await Promise.all([
      Withdrawal.find({ agentId })
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Withdrawal.countDocuments({ agentId }),
    ]);

    return {
      success: true,
      data: withdrawals,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }
}
