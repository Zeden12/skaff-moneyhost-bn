import CompanySavings, { ICompanySavings } from '../models/company-savings.model';
import Company from '../models/company.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';

interface CreateSavingsInput {
  companyId: string;
  amount: number;
  description?: string;
}

interface GetSavingsHistoryInput {
  companyId: string;
  page?: number;
  limit?: number;
}

export default class CompanySavingsService {
  /**
   * Create a new savings deposit for a company
   */
  public static async createSavings({
    companyId,
    amount,
    description,
  }: CreateSavingsInput): Promise<{
    savings: ICompanySavings;
    newSavingsBalance: number;
    newWalletBalance: number;
  }> {
    if (!companyId || !amount || amount <= 0) {
      throw new ValidationError('Valid companyId and positive amount are required');
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Find company and validate
      const company = await Company.findById(companyId).session(session);
      if (!company) {
        throw new NotFoundError('Company not found');
      }

      // Find company wallet
      const companyWallet = await Wallet.findOne({
        ownerType: 'company',
        ownerId: companyId,
      }).session(session);

      if (!companyWallet) {
        throw new NotFoundError('Company wallet not found');
      }

      // Check if company wallet is locked
      if (companyWallet.locked) {
        throw new ForbiddenError('Company wallet is locked');
      }

      // Check sufficient balance in company wallet
      if (companyWallet.balance < amount) {
        throw new ValidationError(
          `Insufficient balance in company wallet. Available: $${companyWallet.balance}, Required: $${amount}`
        );
      }

      // Deduct from company wallet
      companyWallet.balance -= amount;
      await companyWallet.save({ session });

      // Add to company savings balance
      company.savingsBalance += amount;
      await company.save({ session });

      // Create savings record
      const savings = await CompanySavings.create(
        [
          {
            companyId,
            amount,
            description,
            transactionType: 'deposit',
          },
        ],
        { session }
      );

      await session.commitTransaction();

      return {
        savings: savings[0],
        newSavingsBalance: company.savingsBalance,
        newWalletBalance: companyWallet.balance,
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  /**
   * Get savings balance for a company
   */
  public static async getSavingsBalance(companyId: string): Promise<number> {
    const company = await Company.findById(companyId).select('savingsBalance');
    if (!company) {
      throw new NotFoundError('Company not found');
    }
    return company.savingsBalance;
  }

  /**
   * Get savings history for a company
   */
  public static async getSavingsHistory({
    companyId,
    page = 1,
    limit = 10,
  }: GetSavingsHistoryInput) {
    const skip = (page - 1) * limit;

    const [savings, total] = await Promise.all([
      CompanySavings.find({ companyId })
        .populate('savingsWithdrawalId', 'status agentUserId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      CompanySavings.countDocuments({ companyId }),
    ]);

    return {
      success: true,
      data: savings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get company savings summary
   */
  public static async getSavingsSummary(companyId: string) {
    const company = await Company.findById(companyId).select('savingsBalance name');
    if (!company) {
      throw new NotFoundError('Company not found');
    }

    const [totalDeposits, totalWithdrawals, transactionCount] = await Promise.all([
      CompanySavings.aggregate([
        {
          $match: { companyId: new mongoose.Types.ObjectId(companyId), transactionType: 'deposit' },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      CompanySavings.aggregate([
        {
          $match: {
            companyId: new mongoose.Types.ObjectId(companyId),
            transactionType: 'withdrawal',
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      CompanySavings.countDocuments({ companyId }),
    ]);

    return {
      companyName: company.name,
      currentSavingsBalance: company.savingsBalance,
      totalDeposited: totalDeposits[0]?.total || 0,
      totalWithdrawn: totalWithdrawals[0]?.total || 0,
      transactionCount,
    };
  }
}
