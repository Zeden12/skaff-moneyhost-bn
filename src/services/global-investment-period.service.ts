import GlobalInvestmentPeriod, {
  IGlobalInvestmentPeriod,
} from '../models/global-investment-period.model';
import InvestmentRound from '../models/investment-round.model';
import UserInvestment from '../models/user-investment.model';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import { ForbiddenError } from '../errors/forbidden.error';
import mongoose from 'mongoose';

export class GlobalInvestmentPeriodService {
  /**
   * Create a new global investment period (Admin only)
   */
  static async createGlobalPeriod(data: {
    title: string;
    description?: string;
    investmentStartDate: Date;
    investmentEndDate: Date;
    createdBy: mongoose.Types.ObjectId;
  }): Promise<IGlobalInvestmentPeriod> {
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

    // Check for overlapping periods
    const overlappingPeriod = await GlobalInvestmentPeriod.findOne({
      $or: [
        {
          investmentStartDate: { $lte: endDate },
          investmentEndDate: { $gte: startDate },
        },
      ],
    });

    if (overlappingPeriod) {
      throw new ValidationError('Global investment period dates overlap with an existing period');
    }

    const globalPeriod = new GlobalInvestmentPeriod({
      ...data,
      status: startDate <= now ? 'active' : 'upcoming',
      isActive: startDate <= now, // Auto-activate if start date has passed
    });

    return await globalPeriod.save();
  }

  /**
   * Activate a global investment period (Admin only)
   */
  static async activateGlobalPeriod(periodId: string): Promise<IGlobalInvestmentPeriod> {
    const period = await GlobalInvestmentPeriod.findById(periodId);

    if (!period) {
      throw new NotFoundError('Global investment period not found');
    }

    if (!['upcoming', 'active'].includes(period.status)) {
      throw new ValidationError('Only upcoming or active periods can be activated');
    }

    const now = new Date();
    if (now > period.investmentEndDate) {
      throw new ValidationError('Cannot activate a period that has already ended');
    }

    // This will trigger the pre-save middleware to deactivate other periods
    period.isActive = true;
    period.status = now >= period.investmentStartDate ? 'active' : 'upcoming';

    return await period.save();
  }

  /**
   * Get all global investment periods
   */
  static async getGlobalPeriods(filter?: {
    status?: string;
    isActive?: boolean;
  }): Promise<IGlobalInvestmentPeriod[]> {
    const query: any = {};

    if (filter?.status) query.status = filter.status;
    if (filter?.isActive !== undefined) query.isActive = filter.isActive;

    return await GlobalInvestmentPeriod.find(query)
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 });
  }

  /**
   * Get current active global period
   */
  static async getActivePeriod(): Promise<IGlobalInvestmentPeriod | null> {
    return await GlobalInvestmentPeriod.findOne({
      isActive: true,
    }).populate('createdBy', 'firstName lastName email');
  }

  /**
   * Get specific global period by ID
   */
  static async getGlobalPeriodById(periodId: string): Promise<IGlobalInvestmentPeriod | null> {
    return await GlobalInvestmentPeriod.findById(periodId).populate('createdBy', 'firstName lastName email');
  }

  /**
   * Update global investment period (Admin only)
   */
  static async updateGlobalPeriod(
    periodId: string,
    updates: Partial<{
      title: string;
      description: string;
      investmentStartDate: Date;
      investmentEndDate: Date;
    }>
  ): Promise<IGlobalInvestmentPeriod> {
    const period = await GlobalInvestmentPeriod.findById(periodId);

    if (!period) {
      throw new NotFoundError('Global investment period not found');
    }

    if (period.status === 'active') {
      throw new ForbiddenError('Cannot update an active investment period');
    }

    if (['closed', 'matured', 'paid_out'].includes(period.status)) {
      throw new ForbiddenError('Cannot update completed investment period');
    }

    // Validate date changes
    if (updates.investmentStartDate || updates.investmentEndDate) {
      const startDate = new Date(updates.investmentStartDate || period.investmentStartDate);
      const endDate = new Date(updates.investmentEndDate || period.investmentEndDate);

      if (startDate >= endDate) {
        throw new ValidationError('Investment start date must be before end date');
      }
    }

    Object.assign(period, updates);
    return await period.save();
  }

  /**
   * Delete global investment period (Admin only)
   */
  static async deleteGlobalPeriod(periodId: string): Promise<void> {
    const period = await GlobalInvestmentPeriod.findById(periodId);

    if (!period) {
      throw new NotFoundError('Global investment period not found');
    }

    if (period.isActive) {
      throw new ForbiddenError('Cannot delete an active investment period');
    }

    // Check if there are any investment rounds tied to this period
    // Note: In the new system, we might need to check investment rounds differently

    await GlobalInvestmentPeriod.findByIdAndDelete(periodId);
  }

  /**
   * Update global period statuses (automated process)
   */
  static async updateGlobalPeriodStatuses(): Promise<void> {
    const now = new Date();

    // Update upcoming periods to active
    await GlobalInvestmentPeriod.updateMany(
      {
        status: 'upcoming',
        investmentStartDate: { $lte: now },
        isActive: true,
      },
      { status: 'active' }
    );

    // Update active periods to closed (investment period ended)
    await GlobalInvestmentPeriod.updateMany(
      {
        status: 'active',
        investmentEndDate: { $lt: now },
      },
      { status: 'closed', isActive: false }
    );
  }

  /**
   * Get global period statistics
   */
  static async getGlobalPeriodStats(periodId: string): Promise<{
    period: IGlobalInvestmentPeriod;
    totalCompanies: number;
    totalInvestors: number;
    totalInvested: number;
    averageInvestment: number;
  }> {
    const period = await GlobalInvestmentPeriod.findById(periodId).populate(
      'createdBy',
      'firstName lastName email'
    );

    if (!period) {
      throw new NotFoundError('Global investment period not found');
    }

    // Get statistics from investment rounds for this specific period
    const roundStats = await InvestmentRound.aggregate([
      {
        $match: { globalPeriodId: new mongoose.Types.ObjectId(periodId) }
      },
      {
        $group: {
          _id: null,
          totalCompanies: { $sum: 1 },
          totalInvested: { $sum: '$totalInvestmentAmount' },
          totalShares: { $sum: '$soldShares' },
        },
      },
    ]);

    // Get total unique investors for this specific period
    const investorStats = await UserInvestment.aggregate([
      {
        $match: { globalPeriodId: new mongoose.Types.ObjectId(periodId) }
      },
      {
        $group: {
          _id: '$userId',
        },
      },
      {
        $group: {
          _id: null,
          totalInvestors: { $sum: 1 },
        },
      },
    ]);

    // Get total investment amount from user investments
    const userInvestmentStats = await UserInvestment.aggregate([
      {
        $match: { globalPeriodId: new mongoose.Types.ObjectId(periodId) }
      },
      {
        $group: {
          _id: null,
          totalUserInvested: { $sum: '$totalInvested' },
          totalInvestments: { $sum: 1 },
        },
      },
    ]);

    const stats = roundStats[0] || {
      totalCompanies: 0,
      totalInvested: 0,
      totalShares: 0,
    };

    const totalInvestors = investorStats[0]?.totalInvestors || 0;
    const userStats = userInvestmentStats[0] || { totalUserInvested: 0, totalInvestments: 0 };

    const totalInvested = userStats.totalUserInvested || stats.totalInvested;

    return {
      period,
      totalCompanies: stats.totalCompanies,
      totalInvestors,
      totalInvested,
      averageInvestment: totalInvestors > 0 ? totalInvested / totalInvestors : 0,
    };
  }

  /**
   * Get statistics for the active global period
   */
  static async getActiveGlobalPeriodStats(): Promise<{
    period: IGlobalInvestmentPeriod;
    totalCompanies: number;
    totalInvestors: number;
    totalInvested: number;
    averageInvestment: number;
  }> {
    const activePeriod = await this.getActivePeriod();

    if (!activePeriod) {
      throw new NotFoundError('No active global investment period found');
    }

    return this.getGlobalPeriodStats(activePeriod._id.toString());
  }
}
