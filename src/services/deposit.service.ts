import Deposit, { IDeposit } from '../models/deposit.model';
import User from '../models/user.model';
import Agent from '../models/agent.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

interface CreateDepositInput {
  userId: string;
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
    agentUserId,
    amount,
  }: CreateDepositInput): Promise<IDeposit> {
    if (!userId || !agentUserId || !amount || amount <= 0) {
      throw new ValidationError('Invalid deposit data');
    }

    // Verify agent exists and has agent role
    const agentUser = await User.findById(agentUserId);
    if (!agentUser || agentUser.role !== 'agent') {
      throw new NotFoundError('Agent not found or invalid role');
    }

    const deposit = await Deposit.create({
      userId,
      agentUserId,
      amount,
      status: 'pending',
    });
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
      const userWallet = await Wallet.findOne({
        ownerType: 'user',
        ownerId: deposit.userId,
      }).session(session);

      if (!userWallet) throw new NotFoundError('User wallet not found');

      // Credit user's wallet with deposit amount
      userWallet.balance += deposit.amount;
      await userWallet.save({ session });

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

  public static async adminCreditAgent({
    agentUserId,
    amount,
  }: {
    agentUserId: string;
    amount: number;
  }) {
    if (!agentUserId || !amount || amount <= 0) {
      throw new ValidationError('agentUserId and positive amount are required');
    }
    const agentWallet = await Wallet.findOne({ ownerType: 'agent', ownerId: agentUserId });
    if (!agentWallet) {
      throw new NotFoundError('Agent wallet not found');
    }
    agentWallet.balance += amount;
    await agentWallet.save();
    return {
      agentUserId,
      newBalance: agentWallet.balance,
      amountCredited: amount,
    };
  }

  // Helper method to get agent business info by User ID
  public static async getAgentBusinessInfo(agentUserId: string) {
    const agentInfo = await Agent.findOne({ user: agentUserId });
    return agentInfo;
  }
}
