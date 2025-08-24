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
  }> {
    const query: any = { userId };

    if (filter?.status) query.status = filter.status;
    if (filter?.companyId) query.companyId = filter.companyId;
    if (filter?.globalPeriodId) query.globalPeriodId = filter.globalPeriodId;

    const investments = await UserInvestment.find(query)
      .populate('companyId', 'name type location')
      .populate('globalPeriodId', 'title investmentStartDate investmentEndDate maturityDate')
      .populate('investmentRoundId', 'title')
      .sort({ investmentDate: -1 });

    // Calculate summary statistics
    const summary = investments.reduce(
      (acc, investment) => {
        acc.totalInvested += investment.totalInvested;
        acc.totalInterestPaid += investment.totalInterestPaid; // Use new field
        acc.totalPendingInterest += investment.pendingInterest; // Pending interest

        if (investment.status === 'active') acc.activeInvestments++;
        if (investment.status === 'withdrawn' || investment.status === 'cancelled') acc.completedInvestments++;

        return acc;
      },
      {
        totalInvested: 0,
        totalInterestPaid: 0, // Changed from totalExpectedReturn
        totalPendingInterest: 0, // New field
        activeInvestments: 0,
        completedInvestments: 0, // Changed from maturedInvestments
      }
    );

    return { investments, summary };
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
