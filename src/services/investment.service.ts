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

    // Calculate maturity date (first interest payout date)
    const investmentDate = new Date();
    const nextMaturityDate = new Date(investmentDate);
    nextMaturityDate.setMonth(nextMaturityDate.getMonth() + data.investmentDuration);

    // For new interest-only system, we only track the principal amount
    const principal = sharesToBuy * investmentRound.sharePrice;

    // WALLET INTEGRATION: Check user balance and transfer funds
    const userBalance = await WalletService.checkBalance('user', data.userId);
    if (userBalance < principal) {
      throw new ValidationError(
        `Insufficient wallet balance. Available: RWF ${userBalance}, Required: RWF ${principal}`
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
          // Note: No expectedReturn field in new model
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
      // NEW: Interest-only payout system fields
      investmentDate,
      nextMaturityDate,
      totalInterestPaid: 0,
      payoutHistory: [],
      capitalWithdrawalStatus: 'none',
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
   * Calculate periodic interest amount for an investment
   */
  static calculatePeriodicInterest(
    principal: number,
    annualInterestRate: number,
    durationInMonths: number
  ): number {
    const monthlyRate = annualInterestRate / 100 / 12;
    return principal * monthlyRate * durationInMonths;
  }

  /**
   * Calculate total accumulated interest from investment start date
   */
  static calculateAccumulatedInterest(
    principal: number,
    annualInterestRate: number,
    investmentDate: Date,
    currentDate: Date = new Date()
  ): number {
    const timeDiff = currentDate.getTime() - investmentDate.getTime();
    const daysElapsed = Math.floor(timeDiff / (1000 * 3600 * 24));
    const yearsElapsed = daysElapsed / 365;

    return principal * (annualInterestRate / 100) * yearsElapsed;
  }

  /**
   * Update investment's next maturity date (rolling system)
   */
  static calculateNextMaturityDate(currentMaturityDate: Date, durationInMonths: number): Date {
    const nextMaturity = new Date(currentMaturityDate);
    nextMaturity.setMonth(nextMaturity.getMonth() + durationInMonths);
    return nextMaturity;
  }

  /**
   * Get investments ready for interest payout
   */
  static async getInvestmentsReadyForPayout(
    companyId?: mongoose.Types.ObjectId
  ): Promise<IUserInvestment[]> {
    const query: any = {
      status: 'active',
      nextMaturityDate: { $lte: new Date() },
    };

    if (companyId) {
      query.companyId = companyId;
    }

    return await UserInvestment.find(query)
      .populate('userId', 'firstName lastName email')
      .populate('companyId', 'name')
      .sort({ nextMaturityDate: 1 });
  }

  /**
   * Get user's investments grouped by duration
   */
  static async getUserInvestments(userId: string): Promise<{
    activeInvestments: IUserInvestment[];
    completedInvestments: IUserInvestment[];
    totalInvested: number;
    totalInterestPaid: number;
  }> {
    const investments = await UserInvestment.find({ userId })
      .populate('companyId', 'name type location')
      .populate('investmentRoundId', 'title')
      .sort({ investmentDate: -1 });

    const activeInvestments = investments.filter((inv) => inv.status === 'active');
    const completedInvestments = investments.filter((inv) =>
      ['withdrawn', 'cancelled'].includes(inv.status)
    );

    const totalInvested = investments.reduce((sum, inv) => sum + inv.totalInvested, 0);
    const totalInterestPaid = activeInvestments.reduce(
      (sum, inv) => sum + inv.totalInterestPaid,
      0
    );

    return {
      activeInvestments,
      completedInvestments,
      totalInvested,
      totalInterestPaid, // Changed from totalExpectedReturn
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

  /**
   * Request capital withdrawal for an investment
   */
  static async requestCapitalWithdrawal(
    userId: mongoose.Types.ObjectId,
    investmentId: mongoose.Types.ObjectId
  ): Promise<IUserInvestment> {
    const investment = await UserInvestment.findOne({
      _id: investmentId,
      userId,
      status: 'active',
    });

    if (!investment) {
      throw new NotFoundError('Active investment not found');
    }

    if (investment.capitalWithdrawalStatus === 'requested') {
      throw new ValidationError('Capital withdrawal already requested for this investment');
    }

    if (investment.capitalWithdrawalStatus === 'approved') {
      throw new ValidationError('Capital withdrawal already approved. Contact admin to process.');
    }

    // Request the withdrawal
    return await investment.requestCapitalWithdrawal();
  }

  /**
   * Admin approve capital withdrawal
   */
  static async approveCapitalWithdrawal(
    investmentId: mongoose.Types.ObjectId
  ): Promise<IUserInvestment> {
    const investment = await UserInvestment.findById(investmentId);

    if (!investment) {
      throw new NotFoundError('Investment not found');
    }

    if (investment.status !== 'active') {
      throw new ValidationError('Investment is not active');
    }

    if (investment.capitalWithdrawalStatus !== 'requested') {
      throw new ValidationError('No capital withdrawal request found for this investment');
    }

    investment.capitalWithdrawalStatus = 'approved';
    return await investment.save();
  }

  /**
   * Admin reject capital withdrawal
   */
  static async rejectCapitalWithdrawal(
    investmentId: mongoose.Types.ObjectId,
    reason?: string
  ): Promise<IUserInvestment> {
    const investment = await UserInvestment.findById(investmentId);

    if (!investment) {
      throw new NotFoundError('Investment not found');
    }

    if (investment.capitalWithdrawalStatus !== 'requested') {
      throw new ValidationError('No capital withdrawal request found for this investment');
    }

    investment.capitalWithdrawalStatus = 'none';
    investment.capitalWithdrawalRequestDate = undefined;

    return await investment.save();
  }

  /**
   * Get all pending capital withdrawal requests
   */
  static async getPendingCapitalWithdrawals(): Promise<IUserInvestment[]> {
    return await UserInvestment.find({
      capitalWithdrawalStatus: 'requested',
    })
      .populate('userId', 'firstName lastName email')
      .populate('companyId', 'name')
      .sort({ capitalWithdrawalRequestDate: 1 });
  }

  /**
   * Get approved capital withdrawals ready for processing
   */
  static async getApprovedCapitalWithdrawals(): Promise<IUserInvestment[]> {
    return await UserInvestment.find({
      capitalWithdrawalStatus: 'approved',
    })
      .populate('userId', 'firstName lastName email')
      .populate('companyId', 'name')
      .sort({ capitalWithdrawalRequestDate: 1 });
  }

  /**
   * Update investment round statuses based on active global period
   */
  static async updateInvestmentRoundStatuses(): Promise<{ activated: number; closed: number }> {
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true });
    
    let activated = 0;
    let closed = 0;

    if (activeGlobalPeriod) {
      // Activate all upcoming rounds in the active global period
      const activatedResult = await InvestmentRound.updateMany(
        {
          globalPeriodId: activeGlobalPeriod._id,
          status: 'upcoming'
        },
        { status: 'active' }
      );
      activated = activatedResult.modifiedCount;
    }

    // Close rounds that belong to inactive global periods
    const inactiveGlobalPeriods = await GlobalInvestmentPeriod.find({ isActive: false });
    const inactiveGlobalPeriodIds = inactiveGlobalPeriods.map(period => period._id);

    if (inactiveGlobalPeriodIds.length > 0) {
      const closedResult = await InvestmentRound.updateMany(
        {
          globalPeriodId: { $in: inactiveGlobalPeriodIds },
          status: 'active'
        },
        { status: 'closed' }
      );
      closed = closedResult.modifiedCount;
    }

    return { activated, closed };
  }
}
