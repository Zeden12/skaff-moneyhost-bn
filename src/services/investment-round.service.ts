import InvestmentRound, { IInvestmentRound } from '../models/investment-round.model';
import UserInvestment from '../models/user-investment.model';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class InvestmentRoundService {
  /**
   * Create a new investment round (Admin only)
   */
  static async createInvestmentRound(data: {
    companyId: mongoose.Types.ObjectId;
    title: string;
    description?: string;
    sharePrice: number;
    interestRate: number;
    investmentStartDate: Date;
    investmentEndDate: Date;
    totalShares: number;
    createdBy: mongoose.Types.ObjectId;
  }): Promise<IInvestmentRound> {
    // Validate dates
    const startDate = new Date(data.investmentStartDate);
    const endDate = new Date(data.investmentEndDate);
    const now = new Date();

    if (startDate <= now) {
      throw new ValidationError('Investment start date must be in the future');
    }

    if (startDate >= endDate) {
      throw new ValidationError('Investment start date must be before end date');
    }

    // Check for overlapping active rounds FOR THE SAME COMPANY
    const overlappingRound = await InvestmentRound.findOne({
      companyId: data.companyId,
      status: { $in: ['upcoming', 'active'] },
      $or: [
        {
          investmentStartDate: { $lte: endDate },
          investmentEndDate: { $gte: startDate },
        },
      ],
    });

    if (overlappingRound) {
      throw new ValidationError(
        'Investment round dates overlap with an existing active round for this company'
      );
    }

    const investmentRound = new InvestmentRound({
      ...data,
      availableShares: data.totalShares,
      soldShares: 0,
      totalInvestmentAmount: 0,
      status: startDate <= now ? 'active' : 'upcoming',
    });

    return await investmentRound.save();
  }

  /**
   * Update an existing investment round (Admin only)
   */
  static async updateInvestmentRound(
    roundId: string,
    updates: Partial<{
      title: string;
      description: string;
      sharePrice: number;
      interestRate: number;
      investmentStartDate: Date;
      investmentEndDate: Date;
      totalShares: number;
    }>,
    companyId?: mongoose.Types.ObjectId
  ): Promise<IInvestmentRound> {
    const round = await InvestmentRound.findById(roundId);

    if (!round) {
      throw new NotFoundError('Investment round not found');
    }

    if (companyId && !round.companyId.equals(companyId)) {
      throw new ForbiddenError('Investment round does not belong to the specified company');
    }

    if (round.status === 'active' && round.soldShares > 0) {
      throw new ForbiddenError('Cannot update investment round that already has investments');
    }
    if (['closed', 'matured', 'paid_out'].includes(round.status)) {
      throw new ForbiddenError('Cannot update completed investment round');
    }

    // Validate date changes
    if (updates.investmentStartDate || updates.investmentEndDate) {
      const startDate = new Date(updates.investmentStartDate || round.investmentStartDate);
      const endDate = new Date(updates.investmentEndDate || round.investmentEndDate);

      if (startDate >= endDate) {
        throw new ValidationError('Investment start date must be before end date');
      }
    }

    if (updates.totalShares && updates.totalShares !== round.totalShares) {
      if (updates.totalShares < round.soldShares) {
        throw new ValidationError('Total shares cannot be less than already sold shares');
      }
      (updates as any)['availableShares'] = updates.totalShares - round.soldShares;
    }

    Object.assign(round, updates);
    return await round.save();
  }

  /**
   * Get all investment rounds with optional filtering
   */
  static async getInvestmentRounds(
    filter: {
      companyId?: string;
      status?: string;
      createdBy?: string;
      includeStats?: boolean;
    } = {}
  ): Promise<IInvestmentRound[]> {
    const query: any = {};

    if (filter.companyId) {
      query.companyId = filter.companyId;
    }

    if (filter.status) {
      query.status = filter.status;
    }

    if (filter.createdBy) {
      query.createdBy = filter.createdBy;
    }

    const rounds = await InvestmentRound.find(query)
      .populate('createdBy', 'firstName lastName email')
      .populate('companyId', 'name type location email')
      .sort({ createdAt: -1 });

    return rounds;
  }

  /**
   * Get a specific investment round by ID
   */
  static async getInvestmentRoundById(roundId: string): Promise<IInvestmentRound> {
    const round = await InvestmentRound.findById(roundId)
      .populate('createdBy', 'firstName lastName email')
      .populate('companyId', 'name type location email');

    if (!round) {
      throw new NotFoundError('Investment round not found');
    }

    return round;
  }

  /**
   * Get current active investment round for a specific company
   */
  static async getActiveInvestmentRound(companyId?: string): Promise<IInvestmentRound | null> {
    const now = new Date();

    const query: any = {
      status: 'active',
      investmentStartDate: { $lte: now },
      investmentEndDate: { $gte: now },
    };

    if (companyId) {
      query.companyId = companyId;
    }

    const round = await InvestmentRound.findOne(query)
      .populate('createdBy', 'firstName lastName email')
      .populate('companyId', 'name type location email');

    return round;
  }

  /**
   * Update investment round status (automated process)
   */
  static async updateInvestmentRoundStatus(): Promise<void> {
    const now = new Date();

    // Update upcoming rounds to active
    await InvestmentRound.updateMany(
      {
        status: 'upcoming',
        investmentStartDate: { $lte: now },
      },
      { status: 'active' }
    );

    // Update active rounds to closed (investment period ended)
    await InvestmentRound.updateMany(
      {
        status: 'active',
        investmentEndDate: { $lt: now },
      },
      { status: 'closed' }
    );

    // Update closed rounds to matured (3 months waiting period ended)
    await InvestmentRound.updateMany(
      {
        status: 'closed',
        maturityDate: { $lte: now },
      },
      { status: 'matured' }
    );
  }

  /**
   * Delete an investment round (Admin only - only if no investments)
   */
  static async deleteInvestmentRound(roundId: string): Promise<void> {
    const round = await InvestmentRound.findById(roundId);

    if (!round) {
      throw new NotFoundError('Investment round not found');
    }

    if (round.soldShares > 0) {
      throw new ForbiddenError('Cannot delete investment round that has investments');
    }

    await InvestmentRound.findByIdAndDelete(roundId);
  }

  /**
   * Get investment round statistics
   */
  static async getInvestmentRoundStats(roundId: string): Promise<{
    round: IInvestmentRound;
    totalInvestors: number;
    averageInvestment: number;
    completionPercentage: number;
  }> {
    const round = await this.getInvestmentRoundById(roundId);

    const investmentStats = await UserInvestment.aggregate([
      { $match: { investmentRoundId: new mongoose.Types.ObjectId(roundId) } },
      {
        $group: {
          _id: null,
          totalInvestors: { $sum: 1 },
          totalInvested: { $sum: '$totalInvested' },
          averageInvestment: { $avg: '$totalInvested' },
        },
      },
    ]);

    const stats = investmentStats[0] || {
      totalInvestors: 0,
      totalInvested: 0,
      averageInvestment: 0,
    };
    const completionPercentage = (round.soldShares / round.totalShares) * 100;

    return {
      round,
      totalInvestors: stats.totalInvestors,
      averageInvestment: stats.averageInvestment,
      completionPercentage: Math.round(completionPercentage * 100) / 100,
    };
  }

  /**
   * Get all investment rounds for a specific company
   */
  static async getCompanyInvestmentRounds(
    companyId: string,
    status?: string
  ): Promise<IInvestmentRound[]> {
    const query: any = { companyId };

    if (status) {
      query.status = status;
    }

    return await InvestmentRound.find(query)
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 });
  }

  /**
   * Get company investment statistics
   */
  static async getCompanyInvestmentStats(companyId: string): Promise<{
    totalRounds: number;
    activeRounds: number;
    totalSharesSold: number;
    totalInvestmentAmount: number;
    averageInterestRate: number;
  }> {
    const stats = await InvestmentRound.aggregate([
      { $match: { companyId: new mongoose.Types.ObjectId(companyId) } },
      {
        $group: {
          _id: null,
          totalRounds: { $sum: 1 },
          activeRounds: {
            $sum: {
              $cond: [{ $in: ['$status', ['upcoming', 'active']] }, 1, 0],
            },
          },
          totalSharesSold: { $sum: '$soldShares' },
          totalInvestmentAmount: { $sum: '$totalInvestmentAmount' },
          averageInterestRate: { $avg: '$interestRate' },
        },
      },
    ]);

    const result = stats[0] || {
      totalRounds: 0,
      activeRounds: 0,
      totalSharesSold: 0,
      totalInvestmentAmount: 0,
      averageInterestRate: 0,
    };

    return {
      ...result,
      averageInterestRate: Math.round(result.averageInterestRate * 100) / 100,
    };
  }
}
