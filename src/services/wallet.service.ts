import Wallet, { IWallet } from '../models/wallet.model';
import Transaction from '../models/transaction.model';
import UserInvestment, { IUserInvestment } from '../models/user-investment.model';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class WalletService {
  /**
   * Get or create wallet for user/company
   */
  static async getOrCreateWallet(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId
  ): Promise<IWallet> {
    let wallet = await Wallet.findOne({ ownerType, ownerId });

    if (!wallet) {
      wallet = new Wallet({
        ownerType,
        ownerId,
        balance: 0,
        locked: false,
      });
      await wallet.save();
    }

    return wallet;
  }

  /**
   * Check wallet balance
   */
  static async checkBalance(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId
  ): Promise<number> {
    const wallet = await this.getOrCreateWallet(ownerType, ownerId);
    return wallet.balance;
  }

  /**
   * Transfer money from user wallet to company wallet for investment
   */
  static async transferInvestmentFunds(data: {
    userId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    amount: number;
    investmentId: mongoose.Types.ObjectId;
    description?: string;
  }): Promise<{
    userWallet: IWallet;
    companyWallet: IWallet;
    transaction: any;
  }> {
    const session = await mongoose.startSession();

    try {
      return await session.withTransaction(async () => {
        // Get user wallet
        const userWallet = await this.getOrCreateWallet('user', data.userId);

        // Check if user wallet is locked
        if (userWallet.locked) {
          throw new ForbiddenError('User wallet is locked');
        }

        // Check sufficient balance
        if (userWallet.balance < data.amount) {
          throw new ValidationError(
            `Insufficient balance. Available: $${userWallet.balance}, Required: $${data.amount}`
          );
        }

        // Get company wallet
        const companyWallet = await this.getOrCreateWallet('company', data.companyId);

        // Deduct from user wallet
        userWallet.balance -= data.amount;
        await userWallet.save({ session });

        // Add to company wallet
        companyWallet.balance += data.amount;
        await companyWallet.save({ session });

        // Create transaction record
        const transaction = new Transaction({
          senderUserId: data.userId,
          receiverUserId: data.companyId, // Company as receiver
          amount: data.amount,
          description: data.description || `Investment in company`,
          status: 'completed',
          transactionType: 'investment',
          transactionReference: this.generateTransactionReference(),
          completedAt: new Date(),
          relatedInvestmentId: data.investmentId,
        });

        await transaction.save({ session });

        return {
          userWallet,
          companyWallet,
          transaction,
        };
      });
    } finally {
      await session.endSession();
    }
  }

  /**
   * Process investment payout when investment matures
   */
  static async processInvestmentPayout(investmentId: mongoose.Types.ObjectId): Promise<{
    userWallet: IWallet;
    companyWallet: IWallet;
    payoutTransaction: any;
    investment: IUserInvestment;
  }> {
    const session = await mongoose.startSession();

    try {
      return await session.withTransaction(async () => {
        // Get investment details
        const investment = await UserInvestment.findById(investmentId)
          .populate('companyId')
          .session(session);

        if (!investment) {
          throw new NotFoundError('Investment not found');
        }

        if (investment.status !== 'active') {
          throw new ValidationError('Investment is not active');
        }

        // Check if investment has matured
        if (new Date() < investment.maturityDate) {
          throw new ValidationError('Investment has not yet matured');
        }

        // Get wallets
        const userWallet = await this.getOrCreateWallet('user', investment.userId);
        const companyWallet = await this.getOrCreateWallet('company', investment.companyId._id);

        // Check if company has sufficient balance for payout
        if (companyWallet.balance < investment.expectedReturn) {
          throw new ValidationError(
            `Company has insufficient funds for payout. Available: $${companyWallet.balance}, Required: $${investment.expectedReturn}`
          );
        }

        // Transfer payout from company to user
        companyWallet.balance -= investment.expectedReturn;
        await companyWallet.save({ session });

        userWallet.balance += investment.expectedReturn;
        await userWallet.save({ session });

        // Update investment status
        investment.status = 'paid_out';
        investment.paidOutAt = new Date();
        await investment.save({ session });

        // Create payout transaction record
        const payoutTransaction = new Transaction({
          senderUserId: investment.companyId._id, // Company as sender
          receiverUserId: investment.userId,
          amount: investment.expectedReturn,
          description: `Investment payout - ${investment.investmentDuration} months matured`,
          status: 'completed',
          transactionType: 'payout',
          transactionReference: this.generateTransactionReference(),
          completedAt: new Date(),
          relatedInvestmentId: investment._id,
        });

        await payoutTransaction.save({ session });

        return {
          userWallet,
          companyWallet,
          payoutTransaction,
          investment,
        };
      });
    } finally {
      await session.endSession();
    }
  }

  /**
   * Process all matured investments for a specific company (Admin controlled)
   */
  static async processCompanyMaturedInvestments(companyId: mongoose.Types.ObjectId): Promise<{
    processedCount: number;
    failedCount: number;
    totalPaidOut: number;
    failures: Array<{ investmentId: string; error: string; userEmail?: string }>;
  }> {
    // Find all matured investments for this company that haven't been paid out
    const maturedInvestments = await UserInvestment.find({
      companyId,
      status: 'active',
      maturityDate: { $lte: new Date() },
    }).populate('userId', 'email firstName lastName');

    let processedCount = 0;
    let failedCount = 0;
    let totalPaidOut = 0;
    const failures: Array<{ investmentId: string; error: string; userEmail?: string }> = [];

    for (const investment of maturedInvestments) {
      try {
        const result = await this.processInvestmentPayout(investment._id);
        processedCount++;
        totalPaidOut += result.investment.expectedReturn;
      } catch (error) {
        failedCount++;
        failures.push({
          investmentId: investment._id.toString(),
          error: error instanceof Error ? error.message : 'Unknown error',
          userEmail: (investment.userId as any)?.email || 'Unknown user',
        });
      }
    }

    return {
      processedCount,
      failedCount,
      totalPaidOut,
      failures,
    };
  }

  /**
   * Get matured investments for a company (for admin review before payout)
   */
  static async getCompanyMaturedInvestments(companyId: mongoose.Types.ObjectId): Promise<{
    maturedInvestments: any[];
    totalPayoutAmount: number;
    companyBalance: number;
    canAffordPayouts: boolean;
  }> {
    // Find all matured investments for this company
    const maturedInvestments = await UserInvestment.find({
      companyId,
      status: 'active',
      maturityDate: { $lte: new Date() },
    })
      .populate('userId', 'firstName lastName email')
      .populate('investmentRoundId', 'title')
      .sort({ maturityDate: 1 });

    const totalPayoutAmount = maturedInvestments.reduce(
      (sum, investment) => sum + investment.expectedReturn,
      0
    );

    const companyWallet = await this.getOrCreateWallet('company', companyId);
    const canAffordPayouts = companyWallet.balance >= totalPayoutAmount;

    return {
      maturedInvestments,
      totalPayoutAmount,
      companyBalance: companyWallet.balance,
      canAffordPayouts,
    };
  }

  /**
   * Process payouts for all matured investments (Global - for backward compatibility)
   */
  static async processMaturedInvestments(): Promise<{
    processedCount: number;
    failedCount: number;
    totalPaidOut: number;
    failures: Array<{ investmentId: string; error: string }>;
  }> {
    // Find all matured investments that haven't been paid out
    const maturedInvestments = await UserInvestment.find({
      status: 'active',
      maturityDate: { $lte: new Date() },
    });

    let processedCount = 0;
    let failedCount = 0;
    let totalPaidOut = 0;
    const failures: Array<{ investmentId: string; error: string }> = [];

    for (const investment of maturedInvestments) {
      try {
        const result = await this.processInvestmentPayout(investment._id);
        processedCount++;
        totalPaidOut += result.investment.expectedReturn;
      } catch (error) {
        failedCount++;
        failures.push({
          investmentId: investment._id.toString(),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return {
      processedCount,
      failedCount,
      totalPaidOut,
      failures,
    };
  }

  /**
   * Add funds to wallet (for testing/admin purposes)
   */
  static async addFunds(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId,
    amount: number
  ): Promise<IWallet> {
    if (amount <= 0) {
      throw new ValidationError('Amount must be positive');
    }

    const wallet = await this.getOrCreateWallet(ownerType, ownerId);
    wallet.balance += amount;
    await wallet.save();

    return wallet;
  }

  /**
   * Get wallet transaction history
   */
  static async getWalletTransactions(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId,
    page: number = 1,
    limit: number = 10
  ): Promise<{
    transactions: any[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const skip = (page - 1) * limit;

    const transactions = await Transaction.find({
      $or: [{ senderUserId: ownerId }, { receiverUserId: ownerId }],
    })
      .populate('senderUserId', 'firstName lastName email name')
      .populate('receiverUserId', 'firstName lastName email name')
      .populate('relatedInvestmentId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Transaction.countDocuments({
      $or: [{ senderUserId: ownerId }, { receiverUserId: ownerId }],
    });

    return {
      transactions,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Generate unique transaction reference
   */
  private static generateTransactionReference(): string {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substring(2, 8);
    return `TXN_${timestamp}_${random}`.toUpperCase();
  }

  /**
   * Lock/unlock wallet
   */
  static async setWalletLockStatus(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId,
    locked: boolean
  ): Promise<IWallet> {
    const wallet = await this.getOrCreateWallet(ownerType, ownerId);
    wallet.locked = locked;
    await wallet.save();
    return wallet;
  }

  /**
   * Get wallet balance and status
   */
  static async getWalletInfo(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId
  ): Promise<{
    wallet: IWallet;
    recentTransactions: any[];
    pendingInvestments: number;
    maturedInvestments: number;
  }> {
    const wallet = await this.getOrCreateWallet(ownerType, ownerId);

    // Get recent transactions
    const recentTransactions = await Transaction.find({
      $or: [{ senderUserId: ownerId }, { receiverUserId: ownerId }],
    })
      .populate('senderUserId', 'firstName lastName email name')
      .populate('receiverUserId', 'firstName lastName email name')
      .sort({ createdAt: -1 })
      .limit(5);

    let pendingInvestments = 0;
    let maturedInvestments = 0;

    if (ownerType === 'user') {
      pendingInvestments = await UserInvestment.countDocuments({
        userId: ownerId,
        status: 'active',
        maturityDate: { $gt: new Date() },
      });

      maturedInvestments = await UserInvestment.countDocuments({
        userId: ownerId,
        status: 'active',
        maturityDate: { $lte: new Date() },
      });
    }

    return {
      wallet,
      recentTransactions,
      pendingInvestments,
      maturedInvestments,
    };
  }
}
