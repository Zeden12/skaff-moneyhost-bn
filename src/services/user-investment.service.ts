import UserInvestment, { IUserInvestment } from '../models/user-investment.model';
import InvestmentRound, { IInvestmentRound } from '../models/investment-round.model';
import GlobalInvestmentPeriod, {
  IGlobalInvestmentPeriod,
} from '../models/global-investment-period.model';
import { NotFoundError } from '../errors/notfound.error';
import mongoose from 'mongoose';

export class UserInvestmentService {
  /**
   * Purchase shares in a company (User action)
   */
  // static async purchaseShares(data: {
  //   userId: mongoose.Types.ObjectId;
  //   companyId: mongoose.Types.ObjectId;
  //   sharesQuantity: number;
  // }): Promise<{
  //   investment: IUserInvestment;
  //   message: string;
  // }> {
  //   const { userId, companyId, sharesQuantity } = data;

  //   // 1. Check if there's an active global investment period
  //   const globalPeriod = await GlobalInvestmentPeriod.findOne({
  //     isActive: true,
  //     status: 'active',
  //   });

  //   if (!globalPeriod) {
  //     throw new ValidationError('No active investment period available');
  //   }

  //   // 2. Verify we're within the investment time window
  //   const now = new Date();
  //   if (now < globalPeriod.investmentStartDate || now > globalPeriod.investmentEndDate) {
  //     throw new ValidationError('Investment window is not currently open');
  //   }

  //   // 3. Find the company's investment round for this global period
  //   const investmentRound = await InvestmentRound.findOne({
  //     companyId,
  //     // In the new system, all rounds should be tied to the global period
  //     status: { $in: ['upcoming', 'active'] },
  //   });

  //   if (!investmentRound) {
  //     throw new NotFoundError('No investment round found for this company');
  //   }

  //   // 4. Check if user already has an investment in this company for this period
  //   const existingInvestment = await UserInvestment.findOne({
  //     userId,
  //     companyId,
  //     globalPeriodId: globalPeriod._id,
  //   });

  //   if (existingInvestment) {
  //     throw new ValidationError('You have already invested in this company for the current period');
  //   }

  //   // 5. Validate share availability
  //   if (sharesQuantity > investmentRound.availableShares) {
  //     throw new ValidationError(
  //       `Only ${investmentRound.availableShares} shares available. You requested ${sharesQuantity}.`
  //     );
  //   }

  //   if (sharesQuantity < 1) {
  //     throw new ValidationError('Minimum purchase is 1 share');
  //   }

  //   // 6. Calculate investment amounts
  //   const totalInvested = sharesQuantity * investmentRound.sharePrice;
  //   const expectedReturn = totalInvested + (totalInvested * investmentRound.interestRate) / 100;

  //   // 7. Create the investment record using a transaction
  //   const session = await mongoose.startSession();
  //   session.startTransaction();

  //   try {
  //     // Create user investment
  //     const userInvestment = new UserInvestment({
  //       userId,
  //       companyId,
  //       globalPeriodId: globalPeriod._id,
  //       investmentRoundId: investmentRound._id,
  //       sharesOwned: sharesQuantity,
  //       sharePrice: investmentRound.sharePrice,
  //       totalInvested,
  //       interestRate: investmentRound.interestRate,
  //       expectedReturn,
  //       status: 'active',
  //       investmentDate: now,
  //       maturityDate: globalPeriod.maturityDate,
  //     });

  //     await userInvestment.save({ session });

  //     // Update investment round statistics
  //     investmentRound.soldShares += sharesQuantity;
  //     investmentRound.availableShares -= sharesQuantity;
  //     investmentRound.totalInvestmentAmount += totalInvested;
  //     await investmentRound.save({ session });

  //     await session.commitTransaction();

  //     // Populate the investment for return
  //     await userInvestment.populate([
  //       { path: 'companyId', select: 'name type' },
  //       { path: 'globalPeriodId', select: 'title maturityDate' },
  //       { path: 'investmentRoundId', select: 'title sharePrice interestRate' },
  //     ]);

  //     return {
  //       investment: userInvestment,
  //       message: `Successfully purchased ${sharesQuantity} shares for $${totalInvested.toFixed(2)}. Expected return: $${expectedReturn.toFixed(2)}`,
  //     };
  //   } catch (error) {
  //     await session.abortTransaction();
  //     throw error;
  //   } finally {
  //     session.endSession();
  //   }
  // }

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
      totalExpectedReturn: number;
      totalPotentialProfit: number;
      activeInvestments: number;
      maturedInvestments: number;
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
        acc.totalExpectedReturn += investment.expectedReturn;
        acc.totalPotentialProfit += investment.expectedReturn - investment.totalInvested;

        if (investment.status === 'active') acc.activeInvestments++;
        if (investment.status === 'matured') acc.maturedInvestments++;

        return acc;
      },
      {
        totalInvested: 0,
        totalExpectedReturn: 0,
        totalPotentialProfit: 0,
        activeInvestments: 0,
        maturedInvestments: 0,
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
  // static async calculatePotentialReturns(
  //   companyId: string,
  //   sharesQuantity: number
  // ): Promise<{
  //   sharePrice: number;
  //   interestRate: number;
  //   totalInvestment: number;
  //   expectedReturn: number;
  //   profit: number;
  //   maturityDate: Date | null;
  // }> {
  //   // Get current global period
  //   const globalPeriod = await GlobalInvestmentPeriod.findOne({
  //     isActive: true,
  //     status: 'active',
  //   });

  //   if (!globalPeriod) {
  //     throw new ValidationError('No active investment period');
  //   }

  //   // Get company's investment round
  //   const investmentRound = await InvestmentRound.findOne({
  //     companyId,
  //     status: { $in: ['upcoming', 'active'] },
  //   });

  //   if (!investmentRound) {
  //     throw new NotFoundError('No investment round found for this company');
  //   }

  //   const totalInvestment = sharesQuantity * investmentRound.sharePrice;
  //   const expectedReturn = totalInvestment + (totalInvestment * investmentRound.interestRate) / 100;
  //   const profit = expectedReturn - totalInvestment;

  //   return {
  //     sharePrice: investmentRound.sharePrice,
  //     interestRate: investmentRound.interestRate,
  //     totalInvestment,
  //     expectedReturn,
  //     profit,
  //     maturityDate: globalPeriod.maturityDate,
  //   };
  // }
}
