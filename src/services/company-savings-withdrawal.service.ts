import CompanySavingsWithdrawal, {
  ICompanySavingsWithdrawal,
} from '../models/company-savings-withdrawal.model';
import CompanySavings from '../models/company-savings.model';
import Company from '../models/company.model';
import Wallet from '../models/wallet.model';
import mongoose from 'mongoose';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';

interface CreateWithdrawalRequestInput {
  companyId: string;
  amount: number;
  description?: string;
}

interface ApproveWithdrawalInput {
  withdrawalId: string;
  adminId: string;
}

interface RejectWithdrawalInput {
  withdrawalId: string;
  adminId: string;
  rejectionReason: string;
}

export default class CompanySavingsWithdrawalService {
  /**
   * Create a withdrawal request from company savings
   */
  public static async createWithdrawalRequest({
    companyId,
    amount,
    description,
  }: CreateWithdrawalRequestInput): Promise<ICompanySavingsWithdrawal> {
    if (!companyId || !amount || amount <= 0) {
      throw new ValidationError('Valid companyId and positive amount are required');
    }

    // Verify company exists
    const company = await Company.findById(companyId);
    if (!company) {
      throw new NotFoundError('Company not found');
    }

    // Check if company has sufficient savings balance
    if (company.savingsBalance < amount) {
      throw new ValidationError(
        `Insufficient savings balance. Available: $${company.savingsBalance}, Requested: $${amount}`
      );
    }

    // Create withdrawal request
    const withdrawalRequest = await CompanySavingsWithdrawal.create({
      companyId,
      amount,
      description,
      status: 'pending',
    });

    return withdrawalRequest;
  }

  /**
   * Admin approves a withdrawal request
   */
  public static async approveWithdrawal({
    withdrawalId,
    adminId,
  }: ApproveWithdrawalInput): Promise<ICompanySavingsWithdrawal> {
    const withdrawal = await CompanySavingsWithdrawal.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal request not found');
    }

    if (withdrawal.status !== 'pending') {
      throw new ValidationError(
        `Withdrawal cannot be approved at this stage (status: ${withdrawal.status})`
      );
    }

    // Update withdrawal status
    withdrawal.status = 'admin_approved';
    withdrawal.adminApprovedAt = new Date();
    withdrawal.adminApprovedBy = new mongoose.Types.ObjectId(adminId);
    await withdrawal.save();

    return withdrawal;
  }

  /**
   * Process approved withdrawal (move money from savings to company wallet)
   */
  public static async processWithdrawal(withdrawalId: string): Promise<{
    withdrawal: ICompanySavingsWithdrawal;
    newSavingsBalance: number;
    newWalletBalance: number;
  }> {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const withdrawal = await CompanySavingsWithdrawal.findById(withdrawalId).session(session);
      if (!withdrawal) {
        throw new NotFoundError('Withdrawal request not found');
      }

      if (withdrawal.status !== 'admin_approved') {
        throw new ValidationError('Withdrawal must be approved by admin first');
      }

      // Find company
      const company = await Company.findById(withdrawal.companyId).session(session);
      if (!company) {
        throw new NotFoundError('Company not found');
      }

      // Find company wallet
      const companyWallet = await Wallet.findOne({
        ownerType: 'company',
        ownerId: withdrawal.companyId,
      }).session(session);

      if (!companyWallet) {
        throw new NotFoundError('Company wallet not found');
      }

      // Check if company still has sufficient savings balance
      if (company.savingsBalance < withdrawal.amount) {
        throw new ValidationError('Insufficient savings balance for withdrawal');
      }

      // Move money from savings to company wallet
      company.savingsBalance -= withdrawal.amount;
      companyWallet.balance += withdrawal.amount;

      // Create savings withdrawal record
      await CompanySavings.create(
        [
          {
            companyId: withdrawal.companyId,
            amount: withdrawal.amount,
            description: withdrawal.description,
            transactionType: 'withdrawal',
            savingsWithdrawalId: withdrawal._id,
          },
        ],
        { session }
      );

      // Update withdrawal status
      withdrawal.status = 'completed';
      withdrawal.completedAt = new Date();

      // Save all changes
      await Promise.all([
        company.save({ session }),
        companyWallet.save({ session }),
        withdrawal.save({ session }),
      ]);

      await session.commitTransaction();

      return {
        withdrawal,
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
   * Reject a withdrawal request
   */
  public static async rejectWithdrawal({
    withdrawalId,
    rejectionReason,
  }: RejectWithdrawalInput): Promise<ICompanySavingsWithdrawal> {
    const withdrawal = await CompanySavingsWithdrawal.findById(withdrawalId);
    if (!withdrawal) {
      throw new NotFoundError('Withdrawal request not found');
    }

    if (withdrawal.status !== 'pending') {
      throw new ValidationError(
        `Withdrawal cannot be rejected at this stage (status: ${withdrawal.status})`
      );
    }

    // Update withdrawal status
    withdrawal.status = 'rejected';
    withdrawal.rejectedAt = new Date();
    withdrawal.rejectionReason = rejectionReason;
    await withdrawal.save();

    return withdrawal;
  }

  /**
   * Get withdrawal requests for admin (pending approvals)
   */
  public static async getWithdrawalRequests(page: number = 1, limit: number = 10, status?: string) {
    const skip = (page - 1) * limit;
    const query: any = {};

    if (status) {
      query.status = status;
    }

    const [withdrawals, total] = await Promise.all([
      CompanySavingsWithdrawal.find(query)
        .populate('companyId', 'name email type location')
        .populate('agentUserId', 'firstName lastName email')
        .populate('adminApprovedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      CompanySavingsWithdrawal.countDocuments(query),
    ]);

    return {
      success: true,
      data: withdrawals,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get company's withdrawal history
   */
  public static async getCompanyWithdrawals(
    companyId: string,
    page: number = 1,
    limit: number = 10
  ) {
    const skip = (page - 1) * limit;

    const [withdrawals, total] = await Promise.all([
      CompanySavingsWithdrawal.find({ companyId })
        .populate('agentUserId', 'firstName lastName email')
        .populate('adminApprovedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      CompanySavingsWithdrawal.countDocuments({ companyId }),
    ]);

    return {
      success: true,
      data: withdrawals,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get withdrawal request by ID
   */
  public static async getWithdrawalById(withdrawalId: string): Promise<ICompanySavingsWithdrawal> {
    const withdrawal = await CompanySavingsWithdrawal.findById(withdrawalId)
      .populate('companyId', 'name email type location')
      .populate('agentUserId', 'firstName lastName email')
      .populate('adminApprovedBy', 'firstName lastName email');

    if (!withdrawal) {
      throw new NotFoundError('Withdrawal request not found');
    }

    return withdrawal;
  }

  /**
   * Get company's pending withdrawal requests
   */
  public static async getCompanyPendingWithdrawals(companyId: string): Promise<ICompanySavingsWithdrawal[]> {
    if (!companyId) {
      throw new ValidationError('Company ID is required');
    }

    // Verify company exists
    const company = await Company.findById(companyId);
    if (!company) {
      throw new NotFoundError('Company not found');
    }

    const pendingWithdrawals = await CompanySavingsWithdrawal.find({
      companyId: new mongoose.Types.ObjectId(companyId),
      status: { $in: ['pending', 'admin_approved'] }
    })
      .populate('adminApprovedBy', 'firstName lastName email')
      .sort({ createdAt: -1 });

    return pendingWithdrawals;
  }
}
