import { Request, Response } from 'express';
import Wallet from '../models/wallet.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import UserInvestment from '../models/user-investment.model';
import Withdrawal from '../models/withdrawal.model';
import Transaction from '../models/transaction.model';
import Deposit from '../models/deposit.model';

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

   /**
   * Get admin wallet statistics for the wallet page
   * @route GET /api/admin/wallet-stats
   */
  static async getWalletStats(req: Request, res: Response): Promise<void> {
    try {
      const now = new Date();
      const todayStart = new Date(now.setHours(0, 0, 0, 0));
      const todayEnd = new Date(now.setHours(23, 59, 59, 999));

      const totalSystemBalanceResult = await Wallet.aggregate([
        {
          $group: {
            _id: null,
            totalBalance: { $sum: '$balance' }
          }
        }
      ]);
      const totalSystemBalance = totalSystemBalanceResult[0]?.totalBalance || 0;

      const [pendingDeposits, pendingWithdrawals] = await Promise.all([
        Deposit.countDocuments({
          status: { $in: ['pending', 'processing'] }
        }),
        Withdrawal.aggregate([
          {
            $match: {
              status: { $in: ['pending', 'agent_approved'] }
            }
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              totalAmount: { $sum: '$amount' }
            }
          }
        ])
      ]);

      const pendingWithdrawalStats = pendingWithdrawals[0] || { count: 0, totalAmount: 0 };
      const totalPendingTransactions = pendingDeposits + pendingWithdrawalStats.count;
      const totalPendingAmount = pendingWithdrawalStats.totalAmount;

      const [todayDeposits, todayWithdrawals, todayTransfers] = await Promise.all([
        Deposit.aggregate([
          {
            $match: {
              createdAt: { $gte: todayStart, $lte: todayEnd },
              status: { $in: ['completed', 'approved'] }
            }
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              totalAmount: { $sum: '$amount' }
            }
          }
        ]),
        
        Withdrawal.aggregate([
          {
            $match: {
              createdAt: { $gte: todayStart, $lte: todayEnd },
              status: 'completed'
            }
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              totalAmount: { $sum: '$amount' }
            }
          }
        ]),

        Transaction.aggregate([
          {
            $match: {
              createdAt: { $gte: todayStart, $lte: todayEnd },
              type: 'transfer',
              status: 'completed'
            }
          },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              totalAmount: { $sum: '$amount' }
            }
          }
        ])
      ]);

      const todayDepositStats = todayDeposits[0] || { count: 0, totalAmount: 0 };
      const todayWithdrawalStats = todayWithdrawals[0] || { count: 0, totalAmount: 0 };
      const todayTransferStats = todayTransfers[0] || { count: 0, totalAmount: 0 };

      const todayTransactionVolume = {
        count: todayDepositStats.count + todayWithdrawalStats.count + todayTransferStats.count,
        totalAmount: todayDepositStats.totalAmount + todayWithdrawalStats.totalAmount + todayTransferStats.totalAmount
      };

      const walletStats = {
        totalSystemBalance: {
          amount: totalSystemBalance,
          label: 'Total System Balance',
          description: 'Sum of all user wallets'
        },
        pendingTransactions: {
          count: totalPendingTransactions,
          amount: totalPendingAmount,
          label: 'Pending Transactions',
          description: `${pendingWithdrawalStats.count} withdrawals, ${pendingDeposits} deposits`
        },
        todayTransactionVolume: {
          count: todayTransactionVolume.count,
          amount: todayTransactionVolume.totalAmount,
          label: "Today's Volume",
          description: `${todayTransactionVolume.count} transactions processed`
        }
      };

      res.status(200).json({
        success: true,
        message: 'Wallet statistics retrieved successfully',
        data: walletStats
      });
    
    } catch (error) {
      console.error('Get wallet stats error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error'
      });
    }
  } 
}
