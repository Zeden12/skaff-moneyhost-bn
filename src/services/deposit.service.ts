import Deposit, { IDeposit } from '../models/deposit.model';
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

interface ConfirmDepositInput {
  depositId: string;
  userId?: string;
  agentId?: string;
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
      userConfirmed: false,
      agentConfirmed: false,
    });
    return deposit;
  }

  public static async agentConfirmDeposit({
    depositId,
    agentId,
  }: ConfirmDepositInput): Promise<IDeposit> {
    const deposit = await Deposit.findById(depositId);
    if (!deposit) throw new NotFoundError('Deposit not found');
    if (!deposit.agentId.equals(agentId))
      throw new ForbiddenError('Not authorized to confirm this deposit');
    if (deposit.agentConfirmed) throw new ValidationError('Deposit already confirmed by agent');
    if (deposit.status !== 'pending')
      throw new ValidationError(`Deposit is not pending (status: ${deposit.status})`);

    const agentWallet = await Wallet.findOne({ ownerType: 'agent', ownerId: deposit.agentId });
    if (!agentWallet) throw new NotFoundError('Agent wallet not found');
    if (agentWallet.balance < deposit.amount)
      throw new ValidationError('Agent has insufficient balance');

    deposit.agentConfirmed = true;
    deposit.agentConfirmedAt = new Date();

    await deposit.save();

    if (deposit.userConfirmed) {
      await DepositService.finalizeDeposit(deposit);
    }

    return deposit;
  }

  public static async userConfirmDeposit({
    depositId,
    userId,
  }: ConfirmDepositInput): Promise<IDeposit> {
    const deposit = await Deposit.findById(depositId);
    if (!deposit) throw new NotFoundError('Deposit not found');
    if (!deposit.userId.equals(userId))
      throw new ForbiddenError('Not authorized to confirm this deposit');
    if (deposit.userConfirmed) throw new ValidationError('Deposit already confirmed by user');
    if (deposit.status !== 'pending')
      throw new ValidationError(`Deposit is not pending (status: ${deposit.status})`);

    deposit.userConfirmed = true;
    deposit.userConfirmedAt = new Date();

    await deposit.save();

    // Finalize if agent already confirmed
    if (deposit.agentConfirmed) {
      await DepositService.finalizeDeposit(deposit);
    }

    return deposit;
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

  private static async finalizeDeposit(deposit: IDeposit) {
    if (deposit.status !== 'pending' || !deposit.userConfirmed || !deposit.agentConfirmed) return;

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const agentWallet = await Wallet.findOne({
        ownerType: 'agent',
        ownerId: deposit.agentId,
      }).session(session);
      const userWallet = await Wallet.findOne({
        ownerType: 'user',
        ownerId: deposit.userId,
      }).session(session);
      if (!agentWallet || !userWallet) throw new Error('Wallet not found');
      if (agentWallet.balance < deposit.amount) throw new Error('Agent has insufficient balance');

      agentWallet.balance -= deposit.amount;
      userWallet.balance += deposit.amount;
      await agentWallet.save();
      await userWallet.save();

      deposit.status = 'approved';
      await deposit.save();
      await session.commitTransaction();
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      session.endSession();
    }
  }
}
