import Withdrawal, { IWithdrawal } from '../models/withdrawal.model';
import Deposit from '../models/deposit.model';
import User from '../models/user.model';
import Agent from '../models/agent.model';
import Company from '../models/company.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

interface CreateWithdrawalInput {
  userId?: string;
  companyId?: string;
  agentUserId: string; // This is the User ID of the agent (not Agent table ID)
  amount: number;
}

interface ApproveWithdrawalInput {
  withdrawalId: string;
  approverId: string;
  approverRole: 'user' | 'agent' | 'admin';
}

export default class WithdrawalService {
  public static async createWithdrawal({
    userId,
    companyId,
    agentUserId,
    amount,
  }: CreateWithdrawalInput): Promise<IWithdrawal> {
    if ((!userId && !companyId) || !agentUserId || !amount || amount <= 0) {
      throw new ValidationError('Invalid withdrawal data');
    }

    if (userId && companyId) {
      throw new ValidationError('Cannot have both userId and companyId');
    }

    // Check if withdrawer has sufficient balance
    let wallet;
    if (userId) {
      wallet = await Wallet.findOne({
        ownerType: 'user',
        ownerId: userId,
      });
      if (!wallet) {
        throw new NotFoundError('User wallet not found');
      }
      
      // Verify user exists
      const user = await User.findById(userId);
      if (!user) {
        throw new NotFoundError('User not found');
      }
    } else if (companyId) {
      wallet = await Wallet.findOne({
        ownerType: 'company',
        ownerId: companyId,
      });
      if (!wallet) {
        throw new NotFoundError('Company wallet not found');
      }
      
      // Verify company exists
      const company = await Company.findById(companyId);
      if (!company) {
        throw new NotFoundError('Company not found');
      }
    }

    if (wallet!.balance < amount) {
      throw new ValidationError('Insufficient balance for withdrawal');
    }

    // Verify agent exists and has agent role
    const agentUser = await User.findById(agentUserId);
    if (!agentUser || agentUser.role !== 'agent') {
      throw new NotFoundError('Agent not found or invalid role');
    }

    const withdrawalData: any = {
      agentUserId,
      amount,
      status: 'pending',
    };

    if (userId) {
      withdrawalData.userId = userId;
    } else {
      withdrawalData.companyId = companyId;
    }

    const withdrawal = await Withdrawal.create(withdrawalData);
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

    if (approverRole === 'admin') {
      // Admin approval step (first step)
      if (withdrawal.status !== 'pending') {
        throw new ValidationError(
          `Withdrawal cannot be approved by admin at this stage (status: ${withdrawal.status})`
        );
      }
      withdrawal.status = 'admin_approved';
      withdrawal.adminApprovedAt = new Date();
    } else if (approverRole === 'agent') {
      // Agent approval step (second step - completes withdrawal)
      if (!withdrawal.agentUserId.equals(approverId)) {
        throw new ForbiddenError('Not authorized to approve this withdrawal');
      }
      if (withdrawal.status !== 'admin_approved') {
        throw new ValidationError('Withdrawal must be approved by admin first');
      }
      withdrawal.status = 'completed';
      withdrawal.agentApprovedAt = new Date();
      withdrawal.completedAt = new Date();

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
      // Find the appropriate wallet (user or company)
      let wallet;
      if (withdrawal.userId) {
        wallet = await Wallet.findOne({
          ownerType: 'user',
          ownerId: withdrawal.userId,
        }).session(session);
        
        if (!wallet) {
          throw new NotFoundError('User wallet not found');
        }
      } else if (withdrawal.companyId) {
        wallet = await Wallet.findOne({
          ownerType: 'company',
          ownerId: withdrawal.companyId,
        }).session(session);
        
        if (!wallet) {
          throw new NotFoundError('Company wallet not found');
        }
      } else {
        throw new ValidationError('No valid withdrawer found');
      }

      // Check if withdrawer still has sufficient balance
      if (wallet.balance < withdrawal.amount) {
        throw new ValidationError('Insufficient balance for withdrawal');
      }

      // Deduct money from withdrawer's wallet (money is NOT added to agent)
      wallet.balance -= withdrawal.amount;
      await wallet.save({ session });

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
    rejectorRole: 'user' | 'company' | 'agent' | 'admin'
  ): Promise<IWithdrawal> {
    const withdrawal = await Withdrawal.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal not found');
    }

    // Check authorization
    if (rejectorRole === 'admin') {
    } else if (rejectorRole === 'agent') {
      if (!withdrawal.agentUserId.equals(rejectorId)) {
        throw new ForbiddenError('Not authorized to reject this withdrawal');
      }
    } else if (rejectorRole === 'user') {
      if (!withdrawal.userId || !withdrawal.userId.equals(rejectorId)) {
        throw new ForbiddenError('Not authorized to reject this withdrawal');
      }
    } else if (rejectorRole === 'company') {
      if (!withdrawal.companyId || !withdrawal.companyId.equals(rejectorId)) {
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

  public static async getUserPendingWithdrawals(
    userId?: string, 
    companyId?: string, 
    page: number = 1, 
    limit: number = 10
  ): Promise<{ withdrawals: IWithdrawal[]; total: number; page: number; totalPages: number }> {
    const skip = (page - 1) * limit;
    const query: any = { 
      status: { $in: ['pending', 'admin_approved'] } // Include pending and admin approved but not agent approved
    };
    
    if (userId) {
      query.userId = userId;
    } else if (companyId) {
      query.companyId = companyId;
    }

    const withdrawals = await Withdrawal.find(query)
      .populate('userId companyId agentUserId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    const total = await Withdrawal.countDocuments(query);
    return { withdrawals, total, page, totalPages: Math.ceil(total / limit) };
  }

  public static async getUserWithdrawals(userId: string, page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;

    const [withdrawals, total] = await Promise.all([
      Withdrawal.find({ userId })
        .populate({
          path: 'agentUserId',
          select: 'firstName lastName email',
        })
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

  public static async getAgentWithdrawals(
    agentUserId: string,
    page: number = 1,
    limit: number = 10
  ) {
    const skip = (page - 1) * limit;

    const [withdrawals, total] = await Promise.all([
      Withdrawal.find({ agentUserId })
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Withdrawal.countDocuments({ agentUserId }),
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

  /**
   * Get pending withdrawals for a specific agent (status: admin_approved)
   */
  public static async getAgentPendingWithdrawals(
    agentUserId: string,
    page: number = 1,
    limit: number = 10
  ): Promise<{ success: boolean; data: IWithdrawal[]; page: number; limit: number; totalPages: number; total: number }> {
    const skip = (page - 1) * limit;
    const query = { agentUserId, status: 'admin_approved' };
    const [withdrawals, total] = await Promise.all([
      Withdrawal.find(query)
        .populate('userId', 'firstName lastName email')
        .populate('companyId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Withdrawal.countDocuments(query),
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
  /**
   * Admin endpoint to get pending withdrawals for admin approval
   */
  public static async getAdminPendingWithdrawals(
    page: number = 1,
    limit: number = 10
  ): Promise<{ success: boolean; data: any[]; page: number; limit: number; totalPages: number; total: number }> {
    const skip = (page - 1) * limit;
    const query = { status: 'pending' };
    const [withdrawals, total] = await Promise.all([
      Withdrawal.find(query)
        .populate('userId', 'firstName lastName email')
        .populate('companyId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Withdrawal.countDocuments(query),
    ]);
    // Enrich with agent user info and branch details
    const enriched = await Promise.all(
      withdrawals.map(async (w) => {
        const agentUser = await User.findById(w.agentUserId).select('firstName lastName email');
        const agentInfo = await Agent.findOne({ user: w.agentUserId }).select('branchName location');
        return {
          ...w.toObject(),
          agentName: agentUser ? `${agentUser.firstName} ${agentUser.lastName}` : undefined,
          agentEmail: agentUser?.email,
          agentBranch: agentInfo?.branchName,
          agentLocation: agentInfo?.location,
        };
      })
    );
    return {
      success: true,
      data: enriched,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  // Helper method to get agent business info by User ID
  public static async getAgentBusinessInfo(agentUserId: string) {
    const agentInfo = await Agent.findOne({ user: agentUserId });
    return agentInfo;
  }

  // Helper method to get all agents (returns User objects with agent role + business info)
  public static async getAllAgentsWithBusinessInfo() {
    const agents = await User.find({ role: 'agent' }).select('firstName lastName email _id');

    // Get business info for each agent
    const agentsWithBusinessInfo = await Promise.all(
      agents.map(async (agent) => {
        const businessInfo = await Agent.findOne({ user: agent._id });
        return {
          ...agent.toObject(),
          businessInfo: businessInfo
            ? {
                branchName: businessInfo.branchName,
                location: businessInfo.location,
                phone: businessInfo.phone,
              }
            : null,
        };
      })
    );

    return agentsWithBusinessInfo;
  }

  // Admin method to get agent's deposits and withdrawals within a timeframe
  public static async getAgentTransactions(
    agentUserId: string,
    startDate: Date,
    endDate: Date,
    page: number = 1,
    limit: number = 10
  ) {
    const agent = await User.findById(agentUserId);
    if (!agent || agent.role !== 'agent') {
      throw new NotFoundError('Agent not found or invalid role');
    }

    const skip = (page - 1) * limit;

    // Get withdrawals for this agent within the timeframe
    const withdrawalQuery = {
      agentUserId: agentUserId,
      createdAt: {
        $gte: startDate,
        $lte: endDate,
      },
    };

    const [withdrawals, withdrawalCount] = await Promise.all([
      Withdrawal.find(withdrawalQuery)
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Withdrawal.countDocuments(withdrawalQuery),
    ]);

    // Get deposits for this agent within the timeframe
    const depositQuery = {
      agentUserId: agentUserId,
      createdAt: {
        $gte: startDate,
        $lte: endDate,
      },
    };

    const [deposits, depositCount] = await Promise.all([
      Deposit.find(depositQuery)
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Deposit.countDocuments(depositQuery),
    ]);

    // Get agent business info
    const businessInfo = await Agent.findOne({ user: agentUserId });

    return {
      success: true,
      data: {
        agent: {
          ...agent.toObject(),
          businessInfo: businessInfo
            ? {
                branchName: businessInfo.branchName,
                location: businessInfo.location,
                phone: businessInfo.phone,
              }
            : null,
        },
        withdrawals: {
          transactions: withdrawals,
          pagination: {
            page,
            limit,
            total: withdrawalCount,
            pages: Math.ceil(withdrawalCount / limit),
          },
        },
        deposits: {
          transactions: deposits,
          pagination: {
            page,
            limit,
            total: depositCount,
            pages: Math.ceil(depositCount / limit),
          },
        },
        timeframe: {
          startDate,
          endDate,
        },
      },
    };
  }
}
