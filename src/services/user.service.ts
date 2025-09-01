import User from '../models/user.model';
import UserInvestment from '../models/user-investment.model';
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

  public static async getAllAgents(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [agents, total] = await Promise.all([
      User.find({ role: 'agent' }).skip(skip).limit(limit),
      User.countDocuments({ role: 'agent' }),
    ]);
    return {
      success: true,
      data: agents,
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
}
