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
   * Process interest-only payout for matured investment period
   */
  static async processInterestPayout(investmentId: mongoose.Types.ObjectId): Promise<{
    userWallet: IWallet;
    companyWallet: IWallet;
    payoutTransaction: any;
    investment: IUserInvestment;
    interestPaid: number;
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

        // Check if investment period has matured for interest payout
        if (new Date() < investment.nextMaturityDate) {
          throw new ValidationError('Investment period has not yet matured for interest payout');
        }

        // Calculate interest amount for this period
        const durationInMonths = investment.investmentDuration;
        const monthlyRate = investment.interestRate / 100 / 12;
        const interestAmount = investment.totalInvested * monthlyRate * durationInMonths;

        // Get wallets
        const userWallet = await this.getOrCreateWallet('user', investment.userId);
        const companyWallet = await this.getOrCreateWallet('company', investment.companyId._id);

        // Check if company has sufficient balance for interest payout
        if (companyWallet.balance < interestAmount) {
          throw new ValidationError(
            `Company has insufficient funds for interest payout. Available: $${companyWallet.balance}, Required: $${interestAmount}`
          );
        }

        // Transfer interest from company to user
        companyWallet.balance -= interestAmount;
        await companyWallet.save({ session });

        userWallet.balance += interestAmount;
        await userWallet.save({ session });

        // Create interest payout transaction record
        const payoutTransaction = new Transaction({
          senderUserId: investment.companyId._id, // Company as sender
          receiverUserId: investment.userId,
          amount: interestAmount,
          description: `Interest payout - ${investment.investmentDuration} months period`,
          status: 'completed',
          transactionType: 'interest_payout',
          transactionReference: this.generateTransactionReference(),
          completedAt: new Date(),
          relatedInvestmentId: investment._id,
        });

        await payoutTransaction.save({ session });

        // Record the interest payout in investment history
        const periodStart = investment.lastPayoutDate || investment.investmentDate;
        const periodEnd = investment.nextMaturityDate;

        await investment.recordInterestPayout(
          interestAmount,
          periodStart,
          periodEnd,
          payoutTransaction._id
        );

        return {
          userWallet,
          companyWallet,
          payoutTransaction,
          investment,
          interestPaid: interestAmount,
        };
      });
    } finally {
      await session.endSession();
    }
  }

  /**
   * Process capital withdrawal (principal return) when requested
   */
  static async processCapitalWithdrawal(investmentId: mongoose.Types.ObjectId): Promise<{
    userWallet: IWallet;
    companyWallet: IWallet;
    withdrawalTransaction: any;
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

        if (investment.capitalWithdrawalStatus !== 'approved') {
          throw new ValidationError('Capital withdrawal has not been approved');
        }

        // Get wallets
        const userWallet = await this.getOrCreateWallet('user', investment.userId);
        const companyWallet = await this.getOrCreateWallet('company', investment.companyId._id);

        // Check if company has sufficient balance for capital withdrawal
        if (companyWallet.balance < investment.totalInvested) {
          throw new ValidationError(
            `Company has insufficient funds for capital withdrawal. Available: $${companyWallet.balance}, Required: $${investment.totalInvested}`
          );
        }

        // Transfer principal from company to user
        companyWallet.balance -= investment.totalInvested;
        await companyWallet.save({ session });

        userWallet.balance += investment.totalInvested;
        await userWallet.save({ session });

        // Create capital withdrawal transaction record
        const withdrawalTransaction = new Transaction({
          senderUserId: investment.companyId._id, // Company as sender
          receiverUserId: investment.userId,
          amount: investment.totalInvested,
          description: `Capital withdrawal - Principal return`,
          status: 'completed',
          transactionType: 'capital_withdrawal',
          transactionReference: this.generateTransactionReference(),
          completedAt: new Date(),
          relatedInvestmentId: investment._id,
        });

        await withdrawalTransaction.save({ session });

        // Complete the capital withdrawal process
        await investment.completeCapitalWithdrawal();

        return {
          userWallet,
          companyWallet,
          withdrawalTransaction,
          investment,
        };
      });
    } finally {
      await session.endSession();
    }
  }

  /**
   * Process investment payout when investment matures (LEGACY - REMOVED)
   * @deprecated This method has been removed in favor of the new interest-only payout system
   * Use processInterestPayout() for interest payments and processCapitalWithdrawal() for principal return
   *
   * The old system of paying principal + interest in one go has been replaced with:
   * 1. Periodic interest payments via processInterestPayout()
   * 2. Optional capital withdrawal via processCapitalWithdrawal()
   */
  static async processInvestmentPayout(investmentId: mongoose.Types.ObjectId): Promise<never> {
    console.log(investmentId);
    throw new ValidationError(
      'Legacy processInvestmentPayout method is no longer supported. ' +
        'Use processInterestPayout() for interest payments or processCapitalWithdrawal() for principal return.'
    );
  }

  /**
   * Find all investments ready for interest payout
   */
  static async findInvestmentsReadyForInterestPayout(): Promise<IUserInvestment[]> {
    const now = new Date();

    return await UserInvestment.find({
      status: 'active',
      nextMaturityDate: { $lte: now },
    }).populate('companyId userId');
  }

  /**
   * Process all matured investments for interest payouts (Admin controlled)
   */
  static async processAllMaturedInterestPayouts(): Promise<{
    successfulPayouts: number;
    failedPayouts: Array<{ investmentId: string; error: string }>;
    totalInterestPaid: number;
  }> {
    const maturedInvestments = await this.findInvestmentsReadyForInterestPayout();
    const results = {
      successfulPayouts: 0,
      failedPayouts: [] as Array<{ investmentId: string; error: string }>,
      totalInterestPaid: 0,
    };

    for (const investment of maturedInvestments) {
      try {
        const result = await this.processInterestPayout(investment._id);
        results.successfulPayouts++;
        results.totalInterestPaid += result.interestPaid;
      } catch (error) {
        results.failedPayouts.push({
          investmentId: investment._id.toString(),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return results;
  }

  /**
   * Process all matured investments for a specific company (Admin controlled)
   */
  /**
   * Process all matured investments for a specific company (LEGACY - DEPRECATED)
   * @deprecated Use processAllMaturedInterestPayouts() for new interest-only system
   */
  static async processCompanyMaturedInvestments(companyId: mongoose.Types.ObjectId): Promise<{
    processedCount: number;
    failedCount: number;
    totalPaidOut: number;
    failures: Array<{ investmentId: string; error: string; userEmail?: string }>;
  }> {
    console.log(companyId);
    throw new ValidationError(
      'Legacy processCompanyMaturedInvestments method is no longer supported. ' +
        'Use processAllMaturedInterestPayouts() for interest payments.'
    );
  }

  /**
   * Get matured investments for a company (LEGACY - DEPRECATED)
   * @deprecated Use getInvestmentsReadyForInterestPayout() for new system
   */
  static async getCompanyMaturedInvestments(companyId: mongoose.Types.ObjectId): Promise<{
    maturedInvestments: any[];
    totalPayoutAmount: number;
    companyBalance: number;
    canAffordPayouts: boolean;
  }> {
    console.log(companyId);
    throw new ValidationError(
      'Legacy getCompanyMaturedInvestments method is no longer supported. ' +
        'Use findInvestmentsReadyForInterestPayout() for interest-ready investments.'
    );
  }

  /**
   * Process payouts for all matured investments (Global - LEGACY DEPRECATED)
   * @deprecated Use processAllMaturedInterestPayouts() for new interest-only system
   */
  static async processMaturedInvestments(): Promise<{
    processedCount: number;
    failedCount: number;
    totalPaidOut: number;
    failures: Array<{ investmentId: string; error: string }>;
  }> {
    throw new ValidationError(
      'Legacy processMaturedInvestments method is no longer supported. ' +
        'Use processAllMaturedInterestPayouts() for interest payments.'
    );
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
