import InvestmentRound, {
  IInvestmentRound,
  IInvestmentOption,
  InvestmentDuration,
} from '../models/investment-round.model';
import UserInvestment, { IUserInvestment } from '../models/user-investment.model';
import GlobalInvestmentPeriod from '../models/global-investment-period.model';
import { WalletService } from './wallet.service';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class InvestmentService {
  /**
   * Create investment round with multiple duration options (Admin only)
   */
  static async createInvestmentRound(data: {
    companyId: mongoose.Types.ObjectId;
    title: string;
    description?: string;
    sharePrice: number;
    totalShares: number;
    investmentOptions: IInvestmentOption[];
    createdBy: mongoose.Types.ObjectId;
  }): Promise<IInvestmentRound> {
    // Get the active global period
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true });
    if (!activeGlobalPeriod) {
      throw new ValidationError('No active global investment period found');
    }

    // Check if there's already an investment round for this company in the active global period
    const existingRound = await InvestmentRound.findOne({
      companyId: data.companyId,
      globalPeriodId: activeGlobalPeriod._id,
    });

    if (existingRound) {
      throw new ValidationError(
        'An investment round already exists for this company in the current global period'
      );
    }

    // Validate investment options
    if (!data.investmentOptions || data.investmentOptions.length === 0) {
      throw new ValidationError('At least one investment option must be provided');
    }

    const validDurations = [3, 6, 12, 24];
    for (const option of data.investmentOptions) {
      if (!validDurations.includes(option.duration)) {
        throw new ValidationError(
          `Invalid investment duration: ${option.duration}. Must be 3, 6, 12, or 24 months`
        );
      }
    }

    const investmentRound = new InvestmentRound({
      ...data,
      globalPeriodId: activeGlobalPeriod._id,
      availableShares: data.totalShares,
      soldShares: 0,
      totalInvestmentAmount: 0,
      status: 'upcoming',
    });

    return await investmentRound.save();
  }

  /**
   * Get available investment rounds with their options for users
   */
  static async getAvailableInvestmentRounds(): Promise<IInvestmentRound[]> {
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true });
    if (!activeGlobalPeriod) {
      return [];
    }

    return await InvestmentRound.find({
      globalPeriodId: activeGlobalPeriod._id,
      status: 'active',
      availableShares: { $gt: 0 },
    })
      .populate('companyId', 'name type location')
      .sort({ createdAt: -1 });
  }

  /**
   * Get investment options for a specific company
   */
  static async getCompanyInvestmentOptions(companyId: string): Promise<{
    company: any;
    investmentRound: IInvestmentRound | null;
    investmentOptions: IInvestmentOption[];
  }> {
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true });
    if (!activeGlobalPeriod) {
      throw new ValidationError('No active global investment period');
    }

    const investmentRound = await InvestmentRound.findOne({
      companyId,
      globalPeriodId: activeGlobalPeriod._id,
      status: 'active',
    }).populate('companyId', 'name type location');

    if (!investmentRound) {
      throw new NotFoundError('No active investment round found for this company');
    }

    return {
      company: investmentRound.companyId,
      investmentRound,
      investmentOptions: investmentRound.investmentOptions,
    };
  }

  /**
   * User makes an investment in a specific duration option
   */
  static async makeInvestment(data: {
    userId: mongoose.Types.ObjectId;
    companyId: mongoose.Types.ObjectId;
    investmentDuration: InvestmentDuration;
    investmentAmount: number;
  }): Promise<IUserInvestment> {
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true });
    if (!activeGlobalPeriod) {
      throw new ValidationError('No active global investment period');
    }

    // Find the investment round
    const investmentRound = await InvestmentRound.findOne({
      companyId: data.companyId,
      globalPeriodId: activeGlobalPeriod._id,
      status: 'active',
    });

    if (!investmentRound) {
      throw new NotFoundError('No active investment round found for this company');
    }

    // Find the specific investment option
    const investmentOption = investmentRound.investmentOptions.find(
      (option) => option.duration === data.investmentDuration
    );

    if (!investmentOption) {
      throw new ValidationError(
        `Investment duration ${data.investmentDuration} months not available for this company`
      );
    }

    // Validate investment amount
    if (data.investmentAmount < investmentOption.minInvestment) {
      throw new ValidationError(`Minimum investment amount is ${investmentOption.minInvestment}`);
    }

    if (investmentOption.maxInvestment && data.investmentAmount > investmentOption.maxInvestment) {
      throw new ValidationError(`Maximum investment amount is ${investmentOption.maxInvestment}`);
    }

    // Calculate shares to buy
    const sharesToBuy = Math.floor(data.investmentAmount / investmentRound.sharePrice);

    if (sharesToBuy > investmentRound.availableShares) {
      throw new ValidationError('Not enough shares available');
    }

    // Calculate maturity date
    const investmentDate = new Date();
    const maturityDate = new Date(investmentDate);
    maturityDate.setMonth(maturityDate.getMonth() + data.investmentDuration);

    // Calculate expected return (using simple interest)
    const principal = sharesToBuy * investmentRound.sharePrice;
    const annualInterest = (principal * investmentOption.interestRate) / 100;
    const timeInYears = data.investmentDuration / 12;
    const expectedReturn = principal + annualInterest * timeInYears;

    // WALLET INTEGRATION: Check user balance and transfer funds
    const userBalance = await WalletService.checkBalance('user', data.userId);
    if (userBalance < principal) {
      throw new ValidationError(
        `Insufficient wallet balance. Available: $${userBalance}, Required: $${principal}`
      );
    }

    // Check if user already has investment in this round with same duration
    const existingInvestment = await UserInvestment.findOne({
      userId: data.userId,
      investmentRoundId: investmentRound._id,
      investmentDuration: data.investmentDuration,
      status: 'active',
    });

    if (existingInvestment) {
      // Update existing investment instead of creating new one
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          // Transfer funds from user to company
          await WalletService.transferInvestmentFunds({
            userId: data.userId,
            companyId: data.companyId,
            amount: principal,
            investmentId: existingInvestment._id,
            description: `Additional investment in ${investmentRound.title} - ${data.investmentDuration} months`,
          });

          // Update existing investment
          existingInvestment.sharesOwned += sharesToBuy;
          existingInvestment.totalInvested += principal;
          existingInvestment.expectedReturn += expectedReturn - principal; // Add only the profit part
          await existingInvestment.save({ session });

          // Update investment round
          investmentRound.availableShares -= sharesToBuy;
          investmentRound.soldShares += sharesToBuy;
          investmentRound.totalInvestmentAmount += principal;
          await investmentRound.save({ session });
        });
      } finally {
        await session.endSession();
      }

      return existingInvestment;
    }

    // Create new investment if none exists with same duration
    const userInvestment = new UserInvestment({
      userId: data.userId,
      companyId: data.companyId,
      globalPeriodId: activeGlobalPeriod._id,
      investmentRoundId: investmentRound._id,
      sharesOwned: sharesToBuy,
      sharePrice: investmentRound.sharePrice,
      totalInvested: principal,
      investmentDuration: data.investmentDuration,
      interestRate: investmentOption.interestRate,
      expectedReturn,
      investmentDate,
      maturityDate,
      status: 'active',
    });

    // Save investment and process wallet transfer in a transaction
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Save the investment
        await userInvestment.save({ session });

        // Transfer funds from user to company
        await WalletService.transferInvestmentFunds({
          userId: data.userId,
          companyId: data.companyId,
          amount: principal,
          investmentId: userInvestment._id,
          description: `Investment in ${investmentRound.title} - ${data.investmentDuration} months`,
        });

        // Update investment round
        investmentRound.availableShares -= sharesToBuy;
        investmentRound.soldShares += sharesToBuy;
        investmentRound.totalInvestmentAmount += principal;
        await investmentRound.save({ session });
      });
    } finally {
      await session.endSession();
    }

    return userInvestment;
  }

  /**
   * Get user's investments grouped by duration
   */
  static async getUserInvestments(userId: string): Promise<{
    activeInvestments: IUserInvestment[];
    maturedInvestments: IUserInvestment[];
    totalInvested: number;
    totalExpectedReturn: number;
  }> {
    const investments = await UserInvestment.find({ userId })
      .populate('companyId', 'name type location')
      .populate('investmentRoundId', 'title')
      .sort({ investmentDate: -1 });

    const activeInvestments = investments.filter((inv) => inv.status === 'active');
    const maturedInvestments = investments.filter((inv) =>
      ['matured', 'paid_out'].includes(inv.status)
    );

    const totalInvested = investments.reduce((sum, inv) => sum + inv.totalInvested, 0);
    const totalExpectedReturn = activeInvestments.reduce((sum, inv) => sum + inv.expectedReturn, 0);

    return {
      activeInvestments,
      maturedInvestments,
      totalInvested,
      totalExpectedReturn,
    };
  }

  /**
   * Admin: Update investment options for a company
   */
  static async updateCompanyInvestmentOptions(
    companyId: string,
    investmentOptions: IInvestmentOption[]
  ): Promise<IInvestmentRound> {
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true });
    if (!activeGlobalPeriod) {
      throw new ValidationError('No active global investment period');
    }

    const investmentRound = await InvestmentRound.findOne({
      companyId,
      globalPeriodId: activeGlobalPeriod._id,
    });

    if (!investmentRound) {
      throw new NotFoundError('Investment round not found for this company');
    }

    investmentRound.investmentOptions = investmentOptions;
    return await investmentRound.save();
  }

  /**
   * Get investment round by ID
   */
  static async getInvestmentRoundById(roundId: string): Promise<IInvestmentRound> {
    const investmentRound = await InvestmentRound.findById(roundId)
      .populate('companyId', 'name type location')
      .populate('globalPeriodId', 'title status');

    if (!investmentRound) {
      throw new NotFoundError('Investment round not found');
    }

    return investmentRound;
  }

  /**
   * Update investment round
   */
  static async updateInvestmentRound(
    roundId: string,
    updates: Partial<{
      title: string;
      description: string;
      sharePrice: number;
      totalShares: number;
      investmentOptions: IInvestmentOption[];
      status: string;
    }>
  ): Promise<IInvestmentRound> {
    const investmentRound = await InvestmentRound.findById(roundId);

    if (!investmentRound) {
      throw new NotFoundError('Investment round not found');
    }

    // Update fields
    Object.keys(updates).forEach((key) => {
      if (updates[key as keyof typeof updates] !== undefined) {
        (investmentRound as any)[key] = updates[key as keyof typeof updates];
      }
    });

    // Recalculate available shares if total shares changed
    if (updates.totalShares) {
      investmentRound.availableShares = updates.totalShares - investmentRound.soldShares;
    }

    return await investmentRound.save();
  }

  /**
   * Delete investment round
   */
  static async deleteInvestmentRound(roundId: string): Promise<void> {
    const investmentRound = await InvestmentRound.findById(roundId);

    if (!investmentRound) {
      throw new NotFoundError('Investment round not found');
    }

    // Check if there are any investments
    const hasInvestments = await UserInvestment.exists({ investmentRoundId: roundId });
    if (hasInvestments) {
      throw new ForbiddenError('Cannot delete investment round with existing investments');
    }

    await InvestmentRound.findByIdAndDelete(roundId);
  }

  /**
   * Get company investment rounds
   */
  static async getCompanyInvestmentRounds(
    companyId: string,
    status?: string
  ): Promise<IInvestmentRound[]> {
    const filter: any = { companyId };
    if (status) {
      filter.status = status;
    }

    return await InvestmentRound.find(filter)
      .populate('globalPeriodId', 'title status')
      .sort({ createdAt: -1 });
  }

  /**
   * Get investment round statistics
   */
  static async getInvestmentRoundStats(roundId: string): Promise<{
    totalInvestors: number;
    totalInvested: number;
    averageInvestment: number;
    investmentsByDuration: { [key: number]: { count: number; amount: number } };
  }> {
    const investmentRound = await InvestmentRound.findById(roundId);
    if (!investmentRound) {
      throw new NotFoundError('Investment round not found');
    }

    const investments = await UserInvestment.find({ investmentRoundId: roundId });

    const stats = {
      totalInvestors: investments.length,
      totalInvested: investments.reduce((sum, inv) => sum + inv.totalInvested, 0),
      averageInvestment: 0,
      investmentsByDuration: {} as { [key: number]: { count: number; amount: number } },
    };

    if (stats.totalInvestors > 0) {
      stats.averageInvestment = stats.totalInvested / stats.totalInvestors;
    }

    // Group by duration
    investments.forEach((inv) => {
      const duration = inv.investmentDuration;
      if (!stats.investmentsByDuration[duration]) {
        stats.investmentsByDuration[duration] = { count: 0, amount: 0 };
      }
      stats.investmentsByDuration[duration].count++;
      stats.investmentsByDuration[duration].amount += inv.totalInvested;
    });

    return stats;
  }

  /**
   * Get company investment statistics
   */
  static async getCompanyInvestmentStats(companyId: string): Promise<{
    totalRounds: number;
    totalInvestors: number;
    totalInvested: number;
    activeInvestments: number;
  }> {
    const rounds = await InvestmentRound.find({ companyId });
    const roundIds = rounds.map((r) => r._id);

    const investments = await UserInvestment.find({
      investmentRoundId: { $in: roundIds },
    });

    return {
      totalRounds: rounds.length,
      totalInvestors: new Set(investments.map((inv) => inv.userId.toString())).size,
      totalInvested: investments.reduce((sum, inv) => sum + inv.totalInvested, 0),
      activeInvestments: investments.filter((inv) => inv.status === 'active').length,
    };
  }
}
