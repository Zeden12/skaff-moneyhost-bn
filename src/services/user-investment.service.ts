import UserInvestment, { IUserInvestment } from '../models/user-investment.model';
import InvestmentRound, { IInvestmentRound } from '../models/investment-round.model';
import GlobalInvestmentPeriod, {
  IGlobalInvestmentPeriod,
} from '../models/global-investment-period.model';
import { NotFoundError } from '../errors/notfound.error';
import mongoose from 'mongoose';

export class UserInvestmentService {
  /**
   * Get user's investment portfolio
   */
  static async getUserInvestments(
    userId: mongoose.Types.ObjectId,
    filter?: {
      status?: string;
      companyId?: string;
      globalPeriodId?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<{
    investments: IUserInvestment[];
    summary: {
      totalInvested: number;
      totalInterestPaid: number; // Changed from totalExpectedReturn
      totalPendingInterest: number; // New field for pending interest
      activeInvestments: number;
      completedInvestments: number; // Changed from maturedInvestments
    };
    pagination?: {
      currentPage: number;
      totalPages: number;
      totalItems: number;
      hasNextPage: boolean;
      hasPrevPage: boolean;
    };
  }> {
    const query: any = { userId };

    if (filter?.status) query.status = filter.status;
    if (filter?.companyId) query.companyId = filter.companyId;
    if (filter?.globalPeriodId) query.globalPeriodId = filter.globalPeriodId;

    // Get total count for pagination
    const totalItems = await UserInvestment.countDocuments(query);

    // Handle pagination
    let investmentsQuery = UserInvestment.find(query)
      .populate('companyId', 'name type location')
      .populate('globalPeriodId', 'title investmentStartDate investmentEndDate maturityDate')
      .populate('investmentRoundId', 'title')
      .sort({ investmentDate: -1 });

    let pagination;
    if (filter?.page && filter?.limit) {
      const page = Math.max(1, filter.page);
      const limit = Math.max(1, Math.min(100, filter.limit)); // Max limit of 100
      const skip = (page - 1) * limit;
      
      investmentsQuery = investmentsQuery.skip(skip).limit(limit);
      
      pagination = {
        currentPage: page,
        totalPages: Math.ceil(totalItems / limit),
        totalItems,
        hasNextPage: page < Math.ceil(totalItems / limit),
        hasPrevPage: page > 1,
      };
    }

    const investments = await investmentsQuery.exec();

    // Calculate summary statistics from ALL investments (not just the paginated ones)
    const allInvestments = await UserInvestment.find({ userId });
    const activeInvestments = await UserInvestment.find({ userId, status: 'active' });
    
    // Calculate pending interest manually for active investments
    const totalPendingInterest = activeInvestments.reduce((total, investment) => {
      const now = new Date();
      const timeSinceInvestment = now.getTime() - investment.investmentDate.getTime();
      const daysElapsed = Math.floor(timeSinceInvestment / (1000 * 3600 * 24));
      const yearsElapsed = daysElapsed / 365;

      const totalAccumulated = investment.totalInvested * (investment.interestRate / 100) * yearsElapsed;
      const pendingForThisInvestment = Math.max(0, totalAccumulated - investment.totalInterestPaid);
      
      return total + pendingForThisInvestment;
    }, 0);
    
    const summary = allInvestments.reduce(
      (acc, investment) => {
        acc.totalInvested += investment.totalInvested;
        acc.totalInterestPaid += investment.totalInterestPaid; // Use new field

        if (investment.status === 'active') acc.activeInvestments++;
        if (investment.status === 'withdrawn' || investment.status === 'cancelled') acc.completedInvestments++;

        return acc;
      },
      {
        totalInvested: 0,
        totalInterestPaid: 0, // Changed from totalExpectedReturn
        totalPendingInterest, // Use calculated value instead of trying to sum virtual property
        activeInvestments: 0,
        completedInvestments: 0, // Changed from maturedInvestments
      }
    );

    // Debug: Log both calculations
    const activeTotalInvested = activeInvestments.reduce((sum, inv) => sum + inv.totalInvested, 0);
    const calculatedPendingInterest = allInvestments
      .filter(inv => inv.status === 'active')
      .reduce((sum, inv) => {
        const now = new Date();
        const timeSinceInvestment = now.getTime() - inv.investmentDate.getTime();
        const daysElapsed = Math.floor(timeSinceInvestment / (1000 * 3600 * 24));
        const yearsElapsed = daysElapsed / 365;
        const totalAccumulated = inv.totalInvested * (inv.interestRate / 100) * yearsElapsed;
        const pending = Math.max(0, totalAccumulated - inv.totalInterestPaid);
        return sum + pending;
      }, 0);

    const result: any = { investments, summary };
    if (pagination) {
      result.pagination = pagination;
    }

    return result;
  }

  /**
   * Get investment details for a specific investment
   */
  static async getInvestmentById(
    investmentId: string,
    userId?: mongoose.Types.ObjectId
  ): Promise<IUserInvestment> {
    const query: any = { _id: investmentId };
    if (userId) query.userId = userId;

    const investment = await UserInvestment.findOne(query)
      .populate('companyId', 'name type location email')
      .populate('globalPeriodId', 'title investmentStartDate investmentEndDate maturityDate')
      .populate('investmentRoundId', 'title description');

    if (!investment) {
      throw new NotFoundError('Investment not found');
    }

    return investment;
  }

  /**
   * Get current investment opportunities (active companies in current period)
   */
  static async getInvestmentOpportunities(userId?: mongoose.Types.ObjectId): Promise<{
    globalPeriod: IGlobalInvestmentPeriod | null;
    opportunities: Array<ReturnType<typeof roundToOpportunity>>;
  }> {
    function roundToOpportunity(
      round: IInvestmentRound,
      userAlreadyInvested: boolean,
      daysRemaining: number
    ) {
      return {
        ...round.toObject(),
        userAlreadyInvested,
        daysRemaining,
      };
    }
    // Get current active global period
    const globalPeriod = await GlobalInvestmentPeriod.findOne({
      isActive: true,
      status: 'active',
    });

    if (!globalPeriod) {
      return { globalPeriod: null, opportunities: [] };
    }

    // Get all available investment rounds for this period
    const investmentRounds = await InvestmentRound.find({
      status: { $in: ['upcoming', 'active'] },
      availableShares: { $gt: 0 },
    })
      .populate('companyId', 'name type location')
      .sort({ sharePrice: 1 });

    // Check if user already invested in each company (if userId provided)
    let userInvestments: IUserInvestment[] = [];
    if (userId) {
      userInvestments = await UserInvestment.find({
        userId,
        globalPeriodId: globalPeriod._id,
      });
    }

    const now = new Date();
    const timeDiff = globalPeriod.investmentEndDate.getTime() - now.getTime();
    const daysRemaining = Math.max(0, Math.ceil(timeDiff / (1000 * 3600 * 24)));

    const opportunities = investmentRounds.map((round) => {
      const userAlreadyInvested = userInvestments.some((inv) =>
        inv.companyId.equals(round.companyId)
      );
      return roundToOpportunity(round, userAlreadyInvested, daysRemaining);
    });

    return { globalPeriod, opportunities };
  }

  /**
   * Calculate potential returns for a given investment
   */
}
