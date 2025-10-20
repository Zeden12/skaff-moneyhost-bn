import Wallet, { IWallet } from '../models/wallet.model';
import Transaction from '../models/transaction.model';
import UserInvestment, { IUserInvestment } from '../models/user-investment.model';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';
import Deposit from '../models/deposit.model';
import Withdrawal from '../models/withdrawal.model';
import Company from '../models/company.model';
import CompanySavings from '../models/company-savings.model';
import User from '../models/user.model';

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

  /**
   * Get wallet overview summary
   */
  static async getWalletOverview(
    ownerType: 'user' | 'company',
    ownerId: mongoose.Types.ObjectId
  ): Promise<any> {
    const wallet = await this.getOrCreateWallet(ownerType, ownerId);
    // Sum approved deposits
    const ownerField = ownerType === 'user' ? 'userId' : 'companyId';
    const depositAgg = await Deposit.aggregate([
      { $match: { [ownerField]: ownerId, status: 'approved' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const totalDeposited = depositAgg[0]?.total || 0;
    // Sum completed withdrawals
    const withdrawalAgg = await Withdrawal.aggregate([
      { $match: { [ownerField]: ownerId, status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const totalWithdrawn = withdrawalAgg[0]?.total || 0;
    // Base overview
    const overview: any = {
      availableBalance: wallet.balance,
      totalDeposited,
      totalWithdrawn,
      lastUpdated: wallet.updatedAt
    };
    // Include total savings for companies from Company.savingsBalance
    if (ownerType === 'company') {
      const company = await Company.findById(ownerId).select('savingsBalance');
      overview.totalSavings = company?.savingsBalance || 0;
    }
    return overview;
  }

  /**
   * Get user dashboard statistics
   */
  static async getUserDashboardStats(userId: mongoose.Types.ObjectId): Promise<{
    walletBalance: number;
    interestEarned: number;
    totalSharesOwned: number;
  }> {
    // Get wallet balance
    const walletBalance = await this.checkBalance('user', userId);

    // Get total shares owned from active investments
    const shareAgg = await UserInvestment.aggregate([
      { $match: { userId, status: 'active' } },
      { $group: { _id: null, totalShares: { $sum: '$sharesOwned' } } }
    ]);
    const totalSharesOwned = shareAgg[0]?.totalShares || 0;

    // Get total interest earned from payout history
    const interestAgg = await UserInvestment.aggregate([
      { $match: { userId } },
      { $group: { _id: null, totalInterest: { $sum: '$totalInterestPaid' } } }
    ]);
    const interestEarned = interestAgg[0]?.totalInterest || 0;

    return {
      walletBalance,
      interestEarned,
      totalSharesOwned,
    };
  }

  /**
   * Get user shares statistics
   */
  static async getUserSharesStats(userId: mongoose.Types.ObjectId): Promise<{
    totalSharesOwned: number;
    totalInvested: number;
    totalLifetimeInvestment: number;
    interestEarned: number;
  }> {
    // Get total shares owned from active investments
    const shareAgg = await UserInvestment.aggregate([
      { $match: { userId, status: 'active' } },
      { $group: { _id: null, totalShares: { $sum: '$sharesOwned' } } }
    ]);
    const totalSharesOwned = shareAgg[0]?.totalShares || 0;

    // Get total invested amount from all investments (active)
    const investedAgg = await UserInvestment.aggregate([
      { $match: { userId, status: 'active' } },
      { $group: { _id: null, totalInvested: { $sum: '$totalInvested' } } }
    ]);
    const totalInvested = investedAgg[0]?.totalInvested || 0;

    const allInvestedAgg = await UserInvestment.aggregate([
      { $match: { userId } },
      { $group: { _id: null, totalInvested: { $sum: '$totalInvested' } } }
    ]);
    const totalInvestedAll = allInvestedAgg[0]?.totalInvested || 0;

    // Get total interest earned from payout history
    const interestAgg = await UserInvestment.aggregate([
      { $match: { userId } },
      { $group: { _id: null, totalInterest: { $sum: '$totalInterestPaid' } } }
    ]);
    const interestEarned = interestAgg[0]?.totalInterest || 0;

    return {
      totalSharesOwned,
      totalInvested, // Active investments only
      totalLifetimeInvestment: totalInvestedAll, // All investments
      interestEarned,
    };
  }

  /**
   * Get user recent activity (last 5 transactions)
   */
  static async getUserRecentActivity(userId: mongoose.Types.ObjectId): Promise<{
    type: string;
    description: string;
    amount: string;
    date: string;
  }[]> {
    // Get last 5 completed transactions where user is sender or receiver
    const transactions = await Transaction.find({
      $or: [
        { senderUserId: userId },
        { receiverUserId: userId }
      ],
      status: 'completed'
    })
    .sort({ completedAt: -1 })
    .limit(5)
    .lean();

    return transactions.map(tx => {
      // Determine if user is sender or receiver
      const isReceiver = tx.receiverUserId.toString() === userId.toString();
      
      // Map transaction type to display type
      let type = 'Transfer';
      switch (tx.transactionType) {
        case 'investment':
          type = 'Invest';
          break;
        case 'interest_payout':
          type = 'Interest';
          break;
        case 'payout':
        case 'capital_withdrawal':
          type = 'Withdraw';
          break;
        default:
          type = 'Transfer';
      }

      // Format amount with + or - prefix
      const amountPrefix = isReceiver ? '+' : '-';
      const formattedAmount = `${amountPrefix}${tx.amount.toLocaleString()} RWF`;

      // Format date
      const formattedDate = tx.completedAt 
        ? new Date(tx.completedAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: '2-digit', 
            day: '2-digit'
          })
        : new Date(tx.createdAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
          });

      return {
        type,
        description: tx.description || `${type} transaction`,
        amount: formattedAmount,
        date: formattedDate
      };
    });
  }

  /**
   * Get user active investments
   */
  static async getUserActiveInvestments(userId: mongoose.Types.ObjectId): Promise<{
    company: string;
    shares: number;
    price: number;
    nextPayout: string;
  }[]> {
    const investments = await UserInvestment.find({ 
      userId, 
      status: 'active' 
    })
    .populate('companyId', 'name')
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

    return investments.map(inv => ({
      company: (inv.companyId as any)?.name || 'Unknown Company',
      shares: inv.sharesOwned,
      price: inv.sharePrice,
      nextPayout: inv.nextMaturityDate 
        ? inv.nextMaturityDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: '2-digit'
          })
        : 'TBD'
    }));
  }

  /**
   * Get user upcoming payouts
   */
  static async getUserUpcomingPayouts(userId: mongoose.Types.ObjectId): Promise<{
    investment: string;
    amount: number;
    date: string;
  }[]> {
    // Get active investments with upcoming payout dates
    const investments = await UserInvestment.find({ 
      userId, 
      status: 'active',
      nextMaturityDate: { $exists: true, $ne: null, $gte: new Date() } // Only future payouts with valid dates
    })
    .populate('companyId', 'name')
    .sort({ nextMaturityDate: 1 }) // Earliest first
    .limit(5)
    .lean();

    return investments.map(inv => {
      // Calculate interest amount for this period
      const durationInMonths = inv.investmentDuration;
      const monthlyRate = inv.interestRate / 100 / 12;
      const interestAmount = inv.totalInvested * monthlyRate * durationInMonths;

      return {
        investment: `${(inv.companyId as any)?.name || 'Unknown'} (${inv.investmentDuration}m)`,
        amount: Math.round(interestAmount),
        date: inv.nextMaturityDate 
          ? inv.nextMaturityDate.toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: '2-digit'
            })
          : 'TBD'
      };
    });
  }

  /**
   * Get company wallet transaction history (deposits, withdrawals, savings)
   */
  static async getCompanyWalletTransactions(
    companyId: mongoose.Types.ObjectId,
    type?: 'deposit' | 'withdraw' | 'save',
    page: number = 1,
    limit: number = 10
  ): Promise<{
    transactions: any[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    const skip = (page - 1) * limit;
    let transactions: any[] = [];

    if (!type || type === 'deposit') {
      // Get deposits
      const deposits = await Deposit.find({ companyId })
        .populate('agentUserId', 'firstName lastName email')
        .sort({ createdAt: -1 });

      const depositTransactions = deposits.map(deposit => ({
        id: (deposit._id as mongoose.Types.ObjectId).toString(),
        type: 'deposit',
        amount: `RWF ${deposit.amount.toLocaleString()}`,
        agent: deposit.agentUserId ? 
          `${(deposit.agentUserId as any).firstName} ${(deposit.agentUserId as any).lastName}` : 
          'Unknown Agent',
        date: deposit.createdAt.toISOString().split('T')[0],
        status: deposit.status === 'approved' ? 'completed' : deposit.status,
        reference: `DEP-${(deposit._id as mongoose.Types.ObjectId).toString().slice(-8).toUpperCase()}`,
        notes: `Deposit request ${deposit.status}`,
        createdAt: deposit.createdAt
      }));

      if (type === 'deposit') {
        transactions = depositTransactions;
      } else {
        transactions.push(...depositTransactions);
      }
    }

    if (!type || type === 'withdraw') {
      // Get withdrawals
      const withdrawals = await Withdrawal.find({ companyId })
        .populate('agentUserId', 'firstName lastName email')
        .sort({ createdAt: -1 });

      const withdrawalTransactions = withdrawals.map(withdrawal => ({
        id: (withdrawal._id as mongoose.Types.ObjectId).toString(),
        type: 'withdraw',
        amount: `RWF ${withdrawal.amount.toLocaleString()}`,
        agent: withdrawal.agentUserId ? 
          `${(withdrawal.agentUserId as any).firstName} ${(withdrawal.agentUserId as any).lastName}` : 
          'Unknown Agent',
        date: withdrawal.createdAt.toISOString().split('T')[0],
        status: withdrawal.status === 'completed' ? 'completed' : 
                withdrawal.status === 'rejected' ? 'failed' : 'pending',
        reference: `WTH-${(withdrawal._id as mongoose.Types.ObjectId).toString().slice(-8).toUpperCase()}`,
        notes: `Withdrawal request ${withdrawal.status}`,
        createdAt: withdrawal.createdAt
      }));

      if (type === 'withdraw') {
        transactions = withdrawalTransactions;
      } else {
        transactions.push(...withdrawalTransactions);
      }
    }

    if (!type || type === 'save') {
      // Get savings transactions
      const savings = await CompanySavings.find({ companyId })
        .sort({ createdAt: -1 });

      const savingsTransactions = savings.map(saving => ({
        id: (saving._id as mongoose.Types.ObjectId).toString(),
        type: 'save',
        amount: `RWF ${saving.amount.toLocaleString()}`,
        agent: 'System', // Savings are usually system transactions
        date: saving.createdAt.toISOString().split('T')[0],
        status: 'completed', // Savings transactions are always completed once created
        reference: `SAV-${(saving._id as mongoose.Types.ObjectId).toString().slice(-8).toUpperCase()}`,
        notes: saving.description || `Savings ${saving.transactionType}`,
        createdAt: saving.createdAt
      }));

      if (type === 'save') {
        transactions = savingsTransactions;
      } else {
        transactions.push(...savingsTransactions);
      }
    }

    // Sort all transactions by creation date (newest first)
    transactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Apply pagination
    const total = transactions.length;
    const paginatedTransactions = transactions.slice(skip, skip + limit);

    // Remove createdAt from final response
    const finalTransactions = paginatedTransactions.map(({ createdAt, ...transaction }) => transaction);

    return {
      transactions: finalTransactions,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }
}
