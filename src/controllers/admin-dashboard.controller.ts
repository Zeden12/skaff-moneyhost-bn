import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Wallet from '../models/wallet.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import UserInvestment from '../models/user-investment.model';
import Withdrawal from '../models/withdrawal.model';

export class AdminDashboardController {
  /**
   * Get comprehensive admin dashboard statistics
   * @route GET /api/admin/dashboard-stats
   */
  static async getDashboardStats(req: Request, res: Response): Promise<void> {
    try {
      // 1. Total Platform Balance (sum of all wallets)
      const totalPlatformBalanceResult = await Wallet.aggregate([
        {
          $group: {
            _id: null,
            totalBalance: { $sum: '$balance' }
          }
        }
      ]);
      const totalPlatformBalance = totalPlatformBalanceResult[0]?.totalBalance || 0;

      // 2. Total Active Investments (sum of all active investment principals)
      const totalActiveInvestmentsResult = await UserInvestment.aggregate([
        {
          $match: {
            status: 'active'
          }
        },
        {
          $group: {
            _id: null,
            totalInvested: { $sum: '$totalInvested' }
          }
        }
      ]);
      const totalActiveInvestments = totalActiveInvestmentsResult[0]?.totalInvested || 0;

      // 3. Pending Withdrawals Value (sum of all pending withdrawal amounts)
      const pendingWithdrawalsResult = await Withdrawal.aggregate([
        {
          $match: {
            status: { $in: ['pending', 'agent_approved', 'admin_approved'] }
          }
        },
        {
          $group: {
            _id: null,
            totalPending: { $sum: '$amount' }
          }
        }
      ]);
      const pendingWithdrawalsValue = pendingWithdrawalsResult[0]?.totalPending || 0;

      // 4. Active Users Count (verified users who are not banned)
      const activeUsersCount = await User.countDocuments({
        isVerified: true,
        isBanned: false,
        role: { $in: ['user', 'agent'] } // Exclude admin users from count
      });

      // 5. Company Savings Balance (sum of all company savings balances)
      const companySavingsResult = await Company.aggregate([
        {
          $group: {
            _id: null,
            totalSavings: { $sum: '$savingsBalance' }
          }
        }
      ]);
      const companySavingsBalance = companySavingsResult[0]?.totalSavings || 0;

      // 6. Company Balance (sum of all company wallet balances)
      const companyBalanceResult = await Wallet.aggregate([
        {
          $match: {
            ownerType: 'company'
          }
        },
        {
          $group: {
            _id: null,
            totalBalance: { $sum: '$balance' }
          }
        }
      ]);
      const companyBalance = companyBalanceResult[0]?.totalBalance || 0;

      // For now, using placeholder values
      const stats = {
        totalPlatformBalance: {
          value: totalPlatformBalance,
          change: "+12.5%", // Placeholder
          isPositive: true
        },
        totalActiveInvestments: {
          value: totalActiveInvestments,
          change: "+8.3%", // Placeholder
          isPositive: true
        },
        pendingWithdrawalsValue: {
          value: pendingWithdrawalsValue,
          change: "-5.2%", // Placeholder
          isPositive: true
        },
        activeUsersCount: {
          value: activeUsersCount,
          change: "+15.7%", // Placeholder
          isPositive: true
        },
        companySavingsBalance: {
          value: companySavingsBalance,
          change: "+6.1%", // Placeholder
          isPositive: true
        },
        companyBalance: {
          value: companyBalance,
          change: "+4.8%", // Placeholder
          isPositive: true
        }
      };

      res.status(200).json({
        success: true,
        message: 'Admin dashboard statistics retrieved successfully',
        data: stats
      });

    } catch (error) {
      console.error('Get admin dashboard stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }

  /**
   * Get additional dashboard metrics for detailed analysis
   * @route GET /api/admin/dashboard-details
   */
  static async getDashboardDetails(req: Request, res: Response): Promise<void> {
    try {

      // Total number of companies
      const totalCompanies = await Company.countDocuments();

      // Total number of agents
      const totalAgents = await User.countDocuments({ role: 'agent', isBanned: false });

      // Pending user verifications
      const pendingVerifications = await User.countDocuments({ 
        verificationStatus: 'pending',
        isBanned: false 
      });

      // Total transactions today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const todayWithdrawals = await Withdrawal.countDocuments({
        createdAt: { $gte: today }
      });

      const details = {
        totalCompanies,
        totalAgents,
        pendingVerifications,
        todayWithdrawals,
        timestamp: new Date()
      };

      res.status(200).json({
        success: true,
        message: 'Admin dashboard details retrieved successfully',
        data: details
      });

    } catch (error) {
      console.error('Get admin dashboard details error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  }
}
