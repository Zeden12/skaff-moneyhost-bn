import bcrypt from 'bcryptjs';
import Company from '../models/company.model';
import User from '../models/user.model';
import Wallet from '../models/wallet.model';
import InvestmentRound from '../models/investment-round.model';
import UserInvestment from '../models/user-investment.model';
import Transaction from '../models/transaction.model';
import GlobalInvestmentPeriod from '../models/global-investment-period.model';
import { Types } from 'mongoose';

export default class CompanyService {
  public static async createCompanyByAdmin({
    name,
    type,
    location,
    email,
    password,
  }: {
    name: string;
    type: string;
    location: string;
    email: string;
    password: string;
  }) {
    try {
      // Check if company with this email already exists
      const existingCompany = await Company.findOne({ email });
      if (existingCompany) {
        throw new Error('Company with this email already exists');
      }

      // Hash the password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      // Create company with hashed password
      const company = await Company.create({
        name,
        type,
        location,
        email,
        password: hashedPassword,
      });

      // Create wallet for the company and link it
      const wallet = await Wallet.create({
        ownerType: 'company',
        ownerId: company._id,
        balance: 0,
      });

      company.wallet = wallet._id as Types.ObjectId;
      await company.save();

      // Remove password from returned company object
      const { password: _, ...companyWithoutPassword } = company.toObject();

      return companyWithoutPassword;
    } catch (error) {
      throw error;
    }
  }

  public static async getAllCompanies(page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      const [companies, total] = await Promise.all([
        Company.find()
          .select('-password')
          .populate('wallet', 'balance')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 }),
        Company.countDocuments(),
      ]);

      // Get share information for each company from investment rounds
      const companiesWithShares = await Promise.all(
        companies.map(async (company) => {
          const investmentRounds = await InvestmentRound.find({ companyId: company._id });
          const totalShares = investmentRounds.reduce((sum, round) => sum + round.totalShares, 0);
          const availableShares = investmentRounds.reduce(
            (sum, round) => sum + round.availableShares,
            0
          );
          const soldShares = investmentRounds.reduce((sum, round) => sum + round.soldShares, 0);

          return {
            ...company.toObject(),
            shareInfo: {
              totalShares,
              availableShares,
              soldShares,
              totalInvestmentRounds: investmentRounds.length,
              activeRounds: investmentRounds.filter((round) => round.status === 'active').length,
            },
          };
        })
      );

      return {
        success: true,
        data: companiesWithShares,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        total,
      };
    } catch (error) {
      throw error;
    }
  }

  public static async getAllAvailableShares(page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      const [investmentRounds, total] = await Promise.all([
        InvestmentRound.find({
          availableShares: { $gt: 0 },
          status: 'active',
        })
          .populate('companyId', 'name type location email')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 }),
        InvestmentRound.countDocuments({
          availableShares: { $gt: 0 },
          status: 'active',
        }),
      ]);

      return {
        success: true,
        data: investmentRounds,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        total,
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get company dashboard data including wallet balance, shares stats, and investor count
   */
  public static async getCompanyDashboard(companyId: Types.ObjectId) {
    try {
      // Get company with wallet
      const company = await Company.findById(companyId).populate('wallet');
      if (!company) {
        throw new Error('Company not found');
      }

      // Get the active global investment period
      const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ 
        isActive: true,
        status: 'active'
      });

      if (!activeGlobalPeriod) {
        // If no active period, return basic data with zeros
        const wallet = company.wallet as any;
        const walletBalance = wallet?.balance || 0;
        
        return {
          walletBalance,
          sharesSold: 0,
          sharesRemaining: 0,
          totalShares: 0,
          totalInvestors: 0,
          savingsBalance: company.savingsBalance || 0,
          companyInfo: {
            name: company.name,
            type: company.type,
            location: company.location,
            email: company.email
          }
        };
      }

      // Get the most recent/active investment round for this company in the active global period
      const recentInvestmentRound = await InvestmentRound.findOne({
        companyId,
        globalPeriodId: activeGlobalPeriod._id,
        status: { $in: ['active', 'closed'] }
      }).sort({ createdAt: -1 });

      let totalShares = 0;
      let sharesSold = 0;
      let sharesRemaining = 0;

      if (recentInvestmentRound) {
        totalShares = recentInvestmentRound.totalShares;
        sharesSold = recentInvestmentRound.soldShares;
        sharesRemaining = recentInvestmentRound.availableShares;
      }

      // Get total investors (unique users who invested in this company during the active global period)
      const totalInvestors = await UserInvestment.distinct('userId', {
        companyId,
        globalPeriodId: activeGlobalPeriod._id,
        status: 'active'
      });
      const uniqueInvestorsCount = totalInvestors.length;

      // Get wallet balance
      const wallet = company.wallet as any;
      const walletBalance = wallet?.balance || 0;

      return {
        walletBalance,
        sharesSold,
        sharesRemaining,
        totalShares,
        totalInvestors: uniqueInvestorsCount,
        savingsBalance: company.savingsBalance || 0,
        companyInfo: {
          name: company.name,
          type: company.type,
          location: company.location,
          email: company.email
        },
        activeGlobalPeriod: {
          id: activeGlobalPeriod._id,
          title: activeGlobalPeriod.title,
          status: activeGlobalPeriod.status
        },
        currentInvestmentRound: recentInvestmentRound ? {
          id: recentInvestmentRound._id,
          title: recentInvestmentRound.title,
          status: recentInvestmentRound.status,
          sharePrice: recentInvestmentRound.sharePrice
        } : null
      };
    } catch (error) {
      throw error;
    }
  }
  /**
   * Get company share offerings (investment options for the current round)
   */
  public static async getCompanyShares(companyId: Types.ObjectId) {
    // Find active global period
    const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ isActive: true, status: 'active' });
    if (!activeGlobalPeriod) {
      return { 
        roundId: null,
        title: null,
        sharePrice: 0,
        totalShares: 0,
        availableShares: 0,
        soldShares: 0,
        totalInvestmentAmount: 0,
        investmentOptions: []
      };
    }
    // Find the most recent active or closed investment round for this company
    const round = await InvestmentRound.findOne({
      companyId,
      globalPeriodId: activeGlobalPeriod._id,
      status: { $in: ['active', 'closed'] }
    }).sort({ createdAt: -1 });
    if (!round) {
      return { 
        roundId: null,
        title: null,
        sharePrice: 0,
        totalShares: 0,
        availableShares: 0,
        soldShares: 0,
        totalInvestmentAmount: 0,
        investmentOptions: []
      };
    }
    return {
      roundId: round._id,
      title: round.title,
      sharePrice: round.sharePrice,
      totalShares: round.totalShares,
      availableShares: round.availableShares,
      soldShares: round.soldShares,
      totalInvestmentAmount: round.totalInvestmentAmount,
      investmentOptions: round.investmentOptions
    };
  }

  /**
   * Get upcoming interest payouts for company investors
   */
  public static async getCompanyUpcomingPayouts(companyId: Types.ObjectId, limit: number = 5) {
    try {
      // Find all active user investments for this company that are due for interest payout
      const upcomingPayouts = await UserInvestment.find({
        companyId,
        status: 'active',
        nextMaturityDate: { $gte: new Date() }
      })
      .populate('userId', 'firstName lastName email')
      .populate('investmentRoundId', 'title sharePrice')
      .populate('globalPeriodId', 'title')
      .sort({ nextMaturityDate: 1 })
      .limit(limit)
      .select('userId nextMaturityDate nextInterestAmount totalInvested interestRate investmentDuration sharesOwned investmentDate lastPayoutDate');

      const formattedPayouts = upcomingPayouts.map(investment => {
        // Calculate days until payout
        const daysUntilPayout = Math.ceil(
          (investment.nextMaturityDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
        );

        // Calculate interest amount manually
        const durationInMonths = investment.investmentDuration;
        const monthlyRate = investment.interestRate / 100 / 12;
        const interestAmount = investment.totalInvested * monthlyRate * durationInMonths;

        return {
          investmentId: investment._id,
          investor: {
            name: `${(investment.userId as any).firstName} ${(investment.userId as any).lastName}`,
            email: (investment.userId as any).email,
            userId: investment.userId
          },
          nextPayoutDate: investment.nextMaturityDate,
          interestAmount: Math.round(interestAmount * 100) / 100, // Round to 2 decimal places
          principalAmount: investment.totalInvested,
          sharesOwned: investment.sharesOwned,
          interestRate: investment.interestRate,
          investmentDuration: investment.investmentDuration,
          daysUntilPayout,
          investmentDate: investment.investmentDate,
          lastPayoutDate: investment.lastPayoutDate,
          roundInfo: {
            title: (investment.investmentRoundId as any)?.title || 'N/A',
            sharePrice: (investment.investmentRoundId as any)?.sharePrice || 0
          },
          globalPeriod: {
            title: (investment.globalPeriodId as any)?.title || 'N/A'
          }
        };
      });

      return formattedPayouts;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get recent transactions for the company
   */
  public static async getCompanyRecentTransactions(companyId: Types.ObjectId, limit: number = 5) {
    try {
      // Get company wallet first
      const company = await Company.findById(companyId).select('wallet');
      if (!company) {
        throw new Error('Company not found');
      }

      // Find transactions where company is sender or receiver
      const transactions = await Transaction.find({
        $or: [
          { senderUserId: companyId },
          { receiverUserId: companyId }
        ]
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('senderUserId receiverUserId amount description status transactionType createdAt transactionReference');
      
      const formattedTransactions = [];
      
      for (const transaction of transactions) {
        
        // Check if company is sender or receiver
        const isSender = transaction.senderUserId.toString() === companyId.toString();
        
        // Get the other party's ID (the one that's NOT the company)
        const otherPartyId = isSender ? transaction.receiverUserId : transaction.senderUserId;
        
        let otherPartyName = 'Unknown';
        let otherPartyEmail = '';
        
        // Try to find the other party as a user first
        const user = await User.findById(otherPartyId).select('firstName lastName email').lean();
        if (user) {
          otherPartyName = `${user.firstName} ${user.lastName}`;
          otherPartyEmail = user.email;
        } else {
          // Try to find as company
          const companyOther = await Company.findById(otherPartyId).select('name email').lean();
          if (companyOther) {
            otherPartyName = companyOther.name;
            otherPartyEmail = companyOther.email;
          }
        }
        
        formattedTransactions.push({
          id: transaction._id,
          amount: transaction.amount,
          type: transaction.transactionType,
          direction: isSender ? 'outgoing' : 'incoming',
          otherParty: {
            name: otherPartyName,
            email: otherPartyEmail
          },
          description: transaction.description || '',
          status: transaction.status,
          date: transaction.createdAt,
          reference: transaction.transactionReference
        });
      }

      return formattedTransactions;
    } catch (error) {
      console.error('Error getting recent transactions:', error);
      throw error;
    }
  }

    /**
   * Get all company investments for interest payout management (upcoming and past)
   */
  public static async getCompanyAllInvestments(companyId: Types.ObjectId) {
    try {
      const allInvestments = await UserInvestment.find({
        companyId,
        status: { $in: ['active', 'withdrawn'] }
      })
      .populate('userId', 'firstName lastName email')
      .populate('investmentRoundId', 'title sharePrice')
      .populate('globalPeriodId', 'title')
      .sort({ nextMaturityDate: 1 })
      .select('userId nextMaturityDate totalInvested interestRate investmentDuration sharesOwned investmentDate lastPayoutDate status totalInterestPaid payoutHistory');

      const formattedInvestments = allInvestments.map(investment => {
        // Calculate interest amount manually
        const durationInMonths = investment.investmentDuration;
        const monthlyRate = investment.interestRate / 100 / 12;
        const interestAmount = investment.totalInvested * monthlyRate * durationInMonths;

        // Determine status based on investment status
        const isUpcoming = investment.status === 'active';
        const isPaid = investment.status === 'withdrawn';

        // Calculate days until payout (only relevant for active investments)
        let daysUntilPayout = 0;
        if (isUpcoming) {
          daysUntilPayout = Math.ceil(
            (investment.nextMaturityDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
          );
        }

        return {
          id: investment._id.toString(),
          investmentId: investment._id,
          investor: `${(investment.userId as any).firstName} ${(investment.userId as any).lastName}`,
          email: (investment.userId as any).email,
          sharesOwned: investment.sharesOwned,
          sharePrice: (investment.investmentRoundId as any)?.sharePrice || 0,
          totalInvested: investment.totalInvested,
          investmentDuration: investment.investmentDuration,
          interestRate: investment.interestRate,
          nextPayoutDate: isUpcoming ? investment.nextMaturityDate.toISOString() : null,
          lastPayoutDate: investment.lastPayoutDate ? investment.lastPayoutDate.toISOString() : investment.investmentDate.toISOString(),
          amountDue: isUpcoming ? Math.round(interestAmount * 100) / 100 : 0,
          status: isUpcoming ? 'upcoming' : 'paid', 
          daysUntilPayout,
          investmentDate: investment.investmentDate,
          totalInterestPaid: investment.totalInterestPaid || 0,
          payoutHistory: investment.payoutHistory || [],
          roundInfo: {
            title: (investment.investmentRoundId as any)?.title || 'N/A',
            sharePrice: (investment.investmentRoundId as any)?.sharePrice || 0
          },
          globalPeriod: {
            title: (investment.globalPeriodId as any)?.title || 'N/A'
          }
        };
      });

      return formattedInvestments;
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get investment summary for active global period: totals and per-investor data
   */
  public static async getCompanyInvestmentSummary(companyId: Types.ObjectId) {
    // Find active global period
    const activePeriod = await GlobalInvestmentPeriod.findOne({ isActive: true, status: 'active' });
    if (!activePeriod) {
      return { totalInvested: 0, totalSharesSold: 0, totalInvestors: 0, investors: [] as any[] };
    }
    // Fetch only the specified fields for active investments
    const investments = await UserInvestment.find(
      { companyId, globalPeriodId: activePeriod._id, status: 'active' },
      {
        userId: 1,
        sharesOwned: 1,
        sharePrice: 1,
        totalInvested: 1,
        investmentDuration: 1,
        interestRate: 1,
        status: 1,
        investmentDate: 1,
        nextMaturityDate: 1,
        totalInterestPaid: 1,
        payoutHistory: 1,
        capitalWithdrawalStatus: 1
      }
    )
      .populate('userId', 'firstName lastName email')
      .lean();
    // Compute totals
    const totalInvested = investments.reduce((sum, inv) => sum + inv.totalInvested, 0);
    const totalSharesSold = investments.reduce((sum, inv) => sum + inv.sharesOwned, 0);
    const totalInvestors = Array.from(new Set(investments.map(inv => inv.userId.toString()))).length;
    return {
      totalInvested,
      totalSharesSold,
      totalInvestors,
      investors: investments
    };
  }

  public static async updateCompanyByAdmin(companyId: string, updateData: {
    name?: string;
    type?: string;
    location?: string;
    email?: string;
  }) {
    try {
      const company = await Company.findById(companyId);
      if (!company) {
        throw new Error('Company not found');
      }

      // Check if email is being updated and if it already exists
      if (updateData.email && updateData.email !== company.email) {
        const existingCompany = await Company.findOne({ email: updateData.email });
        if (existingCompany) {
          throw new Error('Company with this email already exists');
        }
      }

      // Update company fields
      Object.assign(company, updateData);
      await company.save();

      return company;
    } catch (error) {
      console.error('Error updating company:', error);
      throw error;
    }
  }

  public static async deleteCompanyByAdmin(companyId: string) {
    try {
      const company = await Company.findById(companyId);
      if (!company) {
        throw new Error('Company not found');
      }

      // Check if company has any active investments or shares
      const hasShares = company.shares && company.shares.length > 0;
      if (hasShares) {
        throw new Error('Cannot delete company with existing shares. Please remove all shares first.');
      }

      // Delete associated wallet
      if (company.wallet) {
        await Wallet.findByIdAndDelete(company.wallet);
      }

      // Delete the company
      await Company.findByIdAndDelete(companyId);

      return { success: true, message: 'Company deleted successfully' };
    } catch (error) {
      console.error('Error deleting company:', error);
      throw error;
    }
  }
}
