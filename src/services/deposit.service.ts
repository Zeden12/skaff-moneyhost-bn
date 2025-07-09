import Deposit, { IDeposit } from '../models/deposit.model';
import Agent from '../models/agent.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

interface CreateDepositInput {
  userId: string;
  agentId: string;
  amount: number;
}

interface ApproveDepositInput {
  depositId: string;
  agentId: string;
}

export default class DepositService {
  public static async createDeposit({
    userId,
    agentId,
    amount,
  }: CreateDepositInput): Promise<IDeposit> {
    if (!userId || !agentId || !amount || amount <= 0) {
      throw new Error('Invalid deposit data');
    }
    const deposit = await Deposit.create({
      userId,
      agentId,
      amount,
      status: 'pending',
    });
    return deposit;
  }

  public static async approveDeposit({
    depositId,
    agentId,
  }: ApproveDepositInput): Promise<IDeposit> {
    const deposit = await Deposit.findById(depositId);
    if (!deposit) throw new NotFoundError('Deposit not found');

    const agent = await Agent.findById(deposit.agentId);
    if (!agent) throw new NotFoundError('Agent not found');
    if (!agent.user || !agent.user.equals(agentId))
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

  public static async adminCreditAgent({ agentId, amount }: { agentId: string; amount: number }) {
    if (!agentId || !amount || amount <= 0) {
      throw new ValidationError('agentId and positive amount are required');
    }
    const agentWallet = await Wallet.findOne({ ownerType: 'agent', ownerId: agentId });
    if (!agentWallet) {
      throw new NotFoundError('Agent wallet not found');
    }
    agentWallet.balance += amount;
    await agentWallet.save();
    return {
      agentId,
      newBalance: agentWallet.balance,
      amountCredited: amount,
    };
  }
}
