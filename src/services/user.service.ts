import User from '../models/user.model';
import UserInvestment from '../models/user-investment.model';
import GlobalInvestmentPeriod from '../models/global-investment-period.model';
import Share from '../models/share.model';
import Agent from '../models/agent.model';
import emailService from '../utils/email.utils';

export default class UserService {
  public static async deleteUserById(userId: string) {
    return User.findByIdAndDelete(userId);
  }

  public static async getAllUsers(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find({ role: 'user' }).skip(skip).limit(limit),
      User.countDocuments({ role: 'user' }),
    ]);
    return {
      success: true,
      data: users,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  public static async getAllAgents(page: number, limit: number, filters: { name: string; email: string; location: string; status: string } = { name: '', email: '', location: '', status: '' }) {
    const skip = (page - 1) * limit;

    // Build filter query for agents
    const agentFilter: any = {};

    // Filter by agent status if provided
    if (filters.status && filters.status !== '') {
      if (filters.status === 'invited' || filters.status === 'registered') {
        agentFilter.status = filters.status;
      }
    }

    // Get agents with populated user data
    const [agents, total] = await Promise.all([
      Agent.find(agentFilter)
        .populate({
          path: 'user',
          model: 'User',
          select: 'firstName lastName email phone isBanned wallet'
        })
        .skip(skip)
        .limit(limit),
      Agent.countDocuments(agentFilter),
    ]);

    // Apply client-side filters for name, email, location (since they're on the user, not agent)
    let filteredAgents = agents.map(agent => {
      const user = agent.user as any;
      let walletObj: any = {};
      if (user?.wallet) {
        if (typeof user.wallet === "string") {
          try {
            walletObj = JSON.parse(user.wallet);
          } catch {
            walletObj = {};
          }
        } else if (typeof user.wallet === "object") {
          walletObj = user.wallet;
        }
      }

      return {
        _id: user?._id || agent._id,
        firstName: user?.firstName || '',
        lastName: user?.lastName || '',
        email: user?.email || agent.email,
        phone: user?.phone || agent.phone,
        role: 'agent',
        isVerified: user?.isVerified || false,
        isEmailVerified: user?.isEmailVerified || false,
        isBanned: user?.isBanned || false,
        createdAt: user?.createdAt || agent.createdAt,
        updatedAt: user?.updatedAt || agent.updatedAt,
        wallet: user?.wallet || null,
        agentStatus: agent.status,
        branchName: agent.branchName,
        location: agent.location,
        agentPhone: agent.phone,
      };
    });

    // Apply text-based filters
    if (filters.name && filters.name !== '') {
      filteredAgents = filteredAgents.filter(agent =>
        `${agent.firstName} ${agent.lastName}`.toLowerCase().includes(filters.name.toLowerCase())
      );
    }

    if (filters.email && filters.email !== '') {
      filteredAgents = filteredAgents.filter(agent =>
        agent.email.toLowerCase().includes(filters.email.toLowerCase())
      );
    }

    if (filters.location && filters.location !== '') {
      filteredAgents = filteredAgents.filter(agent =>
        agent.location.toLowerCase().includes(filters.location.toLowerCase())
      );
    }

    // For account status filtering (enabled/disabled maps to isBanned)
    if (filters.status && filters.status !== '' && filters.status !== 'invited' && filters.status !== 'registered') {
      if (filters.status === 'enabled') {
        filteredAgents = filteredAgents.filter(agent => !agent.isBanned);
      } else if (filters.status === 'disabled') {
        filteredAgents = filteredAgents.filter(agent => agent.isBanned);
      }
    }

    return {
      success: true,
      data: filteredAgents,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  public static async banUserById(userId: string) {
    return User.findByIdAndUpdate(userId, { isBanned: true }, { new: true });
  }

  public static async unbanUserById(userId: string) {
    return User.findByIdAndUpdate(userId, { isBanned: false }, { new: true });
  }

  public static async getAllBannedUsers(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find({ isBanned: true }).skip(skip).limit(limit),
      User.countDocuments({ isBanned: true }),
    ]);
    return {
      success: true,
      data: users,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  public static async verifyUserById(userId: string) {
    const user = await User.findByIdAndUpdate(userId, { isVerified: true }, { new: true });
    if (user) {
      // Send approval email
      await emailService.sendUserApprovalEmail(user.email, user.firstName);
    }
    return user;
  }

  public static async rejectUserById(userId: string, reason?: string) {
    const user = await User.findByIdAndUpdate(
      userId, 
      { 
        isVerified: false,
        verificationStatus: 'rejected',
        rejectionReason: reason 
      }, 
      { new: true }
    );
    if (user) {
      // Send rejection email
      await emailService.sendUserRejectionEmail(user.email, user.firstName, reason);
    }
    return user;
  }

  public static async getAllPendingUsers(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find({ role: 'user', isVerified: false, verificationStatus: { $ne: 'rejected' } }).skip(skip).limit(limit),
      User.countDocuments({ role: 'user', isVerified: false, verificationStatus: { $ne: 'rejected' } }),
    ]);
    return {
      success: true,
      data: users,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  public static async getAllVerifiedUsers(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      User.find({ role: 'user', isVerified: true }).skip(skip).limit(limit),
      User.countDocuments({ role: 'user', isVerified: true }),
    ]);
    return {
      success: true,
      data: users,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      total,
    };
  }

  public static async getAllInvestors(page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;

      const investorIds = await UserInvestment.distinct('userId');

      const [investors, total] = await Promise.all([
        User.find({
          _id: { $in: investorIds },
          role: 'user',
        })
          .select('firstName lastName email phone createdAt')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 }),
        User.countDocuments({
          _id: { $in: investorIds },
          role: 'user',
        }),
      ]);

      const investorsWithBasicInfo = await Promise.all(
        investors.map(async (investor) => {
          const investments = await UserInvestment.find({ userId: investor._id })
            .populate('companyId', 'name')
            .sort({ investmentDate: -1 });

          const totalShares = investments.reduce((sum, inv) => sum + inv.sharesOwned, 0);

          return {
            _id: investor._id,
            name: `${investor.firstName} ${investor.lastName}`,
            email: investor.email,
            phone: investor.phone,
            totalShares,
            totalInvestments: investments.length,
            joinDate: investor.createdAt,
            investments: investments.map((inv) => ({
              companyName: (inv.companyId as any)?.name || 'Unknown Company',
              shares: inv.sharesOwned,
              amount: inv.totalInvested,
              date: inv.investmentDate,
            })),
          };
        })
      );

      return {
        success: true,
        data: investorsWithBasicInfo,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        total,
      };
    } catch (error) {
      throw error;
    }
  }

  public static async getUserStats() {
    try {
      // Get total users count
      const totalUsers = await User.countDocuments({ role: 'user' });
      
      // Get verified users count
      const verifiedUsers = await User.countDocuments({ role: 'user', isVerified: true });
      
      // Get pending users count
      const pendingUsers = await User.countDocuments({ 
        role: 'user', 
        isVerified: false, 
        verificationStatus: { $ne: 'rejected' } 
      });
      
      // Get banned users count
      const bannedUsers = await User.countDocuments({ role: 'user', isBanned: true });

      // Get total wallet balances (aggregate from Wallet collection)
      const totalBalanceResult = await User.aggregate([
        { $match: { role: 'user' } },
        {
          $lookup: {
            from: 'wallets',
            localField: 'wallet',
            foreignField: '_id',
            as: 'walletData'
          }
        },
        { $unwind: '$walletData' },
        {
          $group: {
            _id: null,
            totalBalance: { $sum: '$walletData.balance' }
          }
        }
      ]);

      const totalMoney = totalBalanceResult.length > 0 ? totalBalanceResult[0].totalBalance : 0;

      // Get active global investment period
      const activeGlobalPeriod = await GlobalInvestmentPeriod.findOne({ 
        status: 'active' 
      });

      console.log('=== DEBUG USER STATS ===');
      console.log('Active global period found:', !!activeGlobalPeriod);
      console.log('Active global period ID:', activeGlobalPeriod?._id);
      console.log('Active global period ID (string):', activeGlobalPeriod?._id.toString());

      // Get total investments from active global period
      let totalInvestment = 0;
      let totalShares = 0;

      if (activeGlobalPeriod) {
        const periodId = activeGlobalPeriod._id.toString();
        console.log('Looking for investments with globalInvestmentPeriodId:', periodId);
        
        // First, let's see what UserInvestment documents exist
        const allUserInvestments = await UserInvestment.find({}).limit(5);
        console.log('Sample UserInvestment documents:');
        allUserInvestments.forEach((inv, index) => {

        });

        // Check how many investments match our period
        const matchingInvestments = await UserInvestment.find({ globalPeriodId: periodId });
        console.log(`Found ${matchingInvestments.length} investments matching period "${periodId}"`);
        
        if (matchingInvestments.length > 0) {
          console.log('Sample matching investments:');
          matchingInvestments.slice(0, 3).forEach((inv, index) => {
            console.log(`  ${index + 1}. totalInvested: ${inv.totalInvested}, sharesOwned: ${inv.sharesOwned}`);
          });
        }
        
        // Get total investment amount for active period
        const totalInvestmentResult = await UserInvestment.aggregate([
          { $match: { globalPeriodId: periodId } },
          {
            $group: {
              _id: null,
              totalInvestment: { $sum: '$totalInvested' }
            }
          }
        ]);
        console.log('Investment aggregation result:', totalInvestmentResult);
        totalInvestment = totalInvestmentResult.length > 0 ? totalInvestmentResult[0].totalInvestment : 0;

        // Get total shares owned for active period
        const totalSharesResult = await UserInvestment.aggregate([
          { $match: { globalPeriodId: periodId } },
          {
            $group: {
              _id: null,
              totalShares: { $sum: '$sharesOwned' }
            }
          }
        ]);
        console.log('Shares aggregation result:', totalSharesResult);
        totalShares = totalSharesResult.length > 0 ? totalSharesResult[0].totalShares : 0;
        
        console.log('Final calculated totalInvestment:', totalInvestment);
        console.log('Final calculated totalShares:', totalShares);
      } else {
        console.log('No active global investment period found');
      }
      console.log('=== END DEBUG ===');

      return {
        totalUsers,
        verifiedUsers,
        pendingUsers,
        bannedUsers,
        totalMoney,
        totalInvestment,
        totalShares,
      };
    } catch (error) {
      throw error;
    }
  }
}
