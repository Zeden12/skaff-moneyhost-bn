import { Request, Response } from 'express';
import WithdrawalService from '../services/withdrawal.service';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';
import User from '../models/user.model';
import Company from '../models/company.model';
import NotificationService from '../services/notification.service';

// Helper function to get all admin user IDs
async function getAdminIds(): Promise<string[]> {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id');
    return admins.map(admin => admin._id.toString());
  } catch (error) {
    console.error('Error fetching admin IDs:', error);
    return []; // Return empty array if error, so notifications don't fail completely
  }
}

export default class WithdrawalController {
  public static async createWithdrawal(req: Request, res: Response) {
    try {
      const userId = req.userId;
      const companyId = req.companyId;
      
      if (!userId && !companyId) {
        return res.status(401).json({ error: 'User or Company not authenticated' });
      }

      const { agentUserId, amount } = req.body;

      const withdrawal = await WithdrawalService.createWithdrawal({ 
        userId, 
        companyId, 
        agentUserId, 
        amount 
      });

      // Define withdrawer name for both logging and notifications
      const withdrawerName = req.user 
        ? `${req.user.firstName} ${req.user.lastName}` 
        : req.company?.name || 'Unknown';

      // Log withdrawal creation
      if (req.user || req.company) {
        try {
          // Get agent email from agentUserId
          const agent = await User.findById(agentUserId).select('email firstName lastName');
          const agentEmail = agent?.email || 'unknown';

          const withdrawerEmail = req.user?.email || req.company?.email || 'unknown';

          await LogUtils.logWithdrawalCreation(
            withdrawerEmail,
            agentEmail,
            amount,
            (withdrawal as any)._id.toString(),
            {
              createdAt: new Date(),
              agentName: agent ? `${agent.firstName} ${agent.lastName}` : 'Unknown Agent',
              withdrawerName,
              withdrawerType: req.user ? 'user' : 'company',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal creation:', logError);
        }
      }

      // Send notifications to both admin and agent
      try {
        console.log('🔔 WithdrawalController: Preparing to send withdrawal request notifications');
        
        // Get agent details for notifications
        const agent = await User.findById(agentUserId).select('firstName lastName email');
        const agentName = agent ? `${agent.firstName} ${agent.lastName}` : 'Unknown Agent';

        const notificationData = {
          amount,
          userName: withdrawerName,
          withdrawalId: (withdrawal as any)._id.toString(),
        };

        console.log('📤 WithdrawalController: Sending notifications with data:', {
          ...notificationData,
          amount: amount.toString(),
          agentName,
        });

        // 1. Notify Admin for approval
        // TODO: Get actual admin IDs from your admin management system
        // For now, using a placeholder - you'll need to implement getAdminIds()
        const adminIds = await getAdminIds(); // You need to implement this function
        
        for (const adminId of adminIds) {
          await NotificationService.notifyWithdrawalRequestToAdmin(adminId, {
            ...notificationData,
            agentName,
          });
          console.log(`✅ WithdrawalController: Admin notification sent to ${adminId}`);
        }

        // 2. Notify Agent (for information - waiting admin approval)
        await NotificationService.notifyWithdrawalRequestToAgent(
          agentUserId,
          notificationData
        );
        console.log('✅ WithdrawalController: Agent notification sent successfully');

      } catch (notificationError) {
        console.error('❌ WithdrawalController: Failed to send withdrawal notifications:', notificationError);
        // Don't fail the request if notification fails
      }

      return res.status(201).json({
        success: true,
        data: withdrawal,
        message: 'Withdrawal request created successfully',
      });
    } catch (error) {
      console.error('Error creating withdrawal:', error);

      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }
      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }

      return res.status(500).json({ error: (error as Error).message || 'Internal server error' });
    }
  }

  public static async approveWithdrawalByAgent(req: Request, res: Response) {
    try {
      const withdrawalId = req.params.id;
      const agentId = req.userId;

      if (!agentId) {
        return res.status(401).json({ error: 'Agent not authenticated' });
      }

      if (!withdrawalId || typeof withdrawalId !== 'string') {
        return res.status(400).json({ error: 'Invalid withdrawal ID' });
      }

      const withdrawal = await WithdrawalService.approveWithdrawal({
        withdrawalId,
        approverId: agentId,
        approverRole: 'agent',
      });

      // Log withdrawal approval by agent
      if (req.user) {
        try {
          // Get user email from withdrawal userId
          const user = await User.findById((withdrawal as any).userId).select(
            'email firstName lastName'
          );
          const userEmail = user?.email || 'unknown';

          await LogUtils.logWithdrawalApproval(
            req.user.email,
            'AGENT',
            userEmail,
            (withdrawal as any).amount,
            withdrawalId,
            {
              approvedByAgent: true,
              approvedAt: new Date(),
              userName: user ? `${user.firstName} ${user.lastName}` : 'Unknown User',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal approval by agent:', logError);
        }
      }

      // Send notification to user
      try {
        console.log('🔔 WithdrawalController: Preparing to send withdrawal approval notification (agent)');
        const user = await User.findById((withdrawal as any).userId).select('firstName lastName');
        const userName = user ? `${user.firstName} ${user.lastName}` : 'User';

        console.log('👤 WithdrawalController: Notifying user:', {
          userId: (withdrawal as any).userId.toString(),
          userName
        });

        console.log('📤 WithdrawalController: Calling NotificationService.notifyWithdrawalApproved with:', {
          userId: (withdrawal as any).userId.toString(),
          amount: (withdrawal as any).amount.toString(),
          userName,
          withdrawalId: withdrawalId,
        });

        await NotificationService.notifyWithdrawalApproved(
          (withdrawal as any).userId.toString(),
          {
            amount: (withdrawal as any).amount,
            userName,
            withdrawalId: withdrawalId,
          }
        );

        console.log('✅ WithdrawalController: Withdrawal approval notification sent successfully (agent)');
      } catch (notificationError) {
        console.error('❌ WithdrawalController: Failed to send withdrawal approval notification (agent):', notificationError);
        // Don't fail the request if notification fails
      }

      return res
        .status(200)
        .json({ success: true, data: withdrawal, message: 'Withdrawal approved by agent' });
    } catch (error) {
      console.error('Error in approveWithdrawalByAgent:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ error: error.message });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  public static async approveWithdrawalByAdmin(req: Request, res: Response) {
    try {
      const withdrawalId = req.params.id;
      const adminId = req.userId;
      // You may want to check if req.user.role === 'admin'
      if (!adminId) {
        return res.status(401).json({ error: 'Admin not authenticated' });
      }
      if (!withdrawalId || typeof withdrawalId !== 'string') {
        return res.status(400).json({ error: 'Invalid withdrawal ID' });
      }
      const withdrawal = await WithdrawalService.approveWithdrawal({
        withdrawalId,
        approverId: adminId,
        approverRole: 'admin',
      });

      // Log withdrawal approval by admin
      if (req.user) {
        try {
          // Get user email from withdrawal userId
          const user = await User.findById((withdrawal as any).userId).select(
            'email firstName lastName'
          );
          const userEmail = user?.email || 'unknown';

          await LogUtils.logWithdrawalApproval(
            req.user.email,
            'ADMIN',
            userEmail,
            (withdrawal as any).amount,
            withdrawalId,
            {
              approvedByAdmin: true,
              approvedAt: new Date(),
              userName: user ? `${user.firstName} ${user.lastName}` : 'Unknown User',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal approval by admin:', logError);
        }
      }

      // Send notification to agent (withdrawal is ready for agent processing)
      try {
        console.log('🔔 WithdrawalController: Preparing to send withdrawal admin approval notification to agent');
        
        // Get user and agent details
        const user = await User.findById((withdrawal as any).userId).select('firstName lastName');
        const userName = user ? `${user.firstName} ${user.lastName}` : 'User';
        
        const adminName = req.user ? `${req.user.firstName} ${req.user.lastName}` : 'Admin';
        const agentId = (withdrawal as any).agentUserId.toString();

        console.log('�‍💻 WithdrawalController: Notifying agent that admin approved:', {
          agentId,
          userName,
          adminName
        });

        console.log('📤 WithdrawalController: Calling NotificationService.notifyWithdrawalAdminApprovedToAgent with:', {
          agentId,
          amount: (withdrawal as any).amount.toString(),
          userName,
          withdrawalId: withdrawalId,
          adminName,
        });

        await NotificationService.notifyWithdrawalAdminApprovedToAgent(
          agentId,
          {
            amount: (withdrawal as any).amount,
            userName,
            withdrawalId: withdrawalId,
            adminName,
          }
        );

        console.log('✅ WithdrawalController: Withdrawal admin approval notification sent to agent successfully');
      } catch (notificationError) {
        console.error('❌ WithdrawalController: Failed to send withdrawal admin approval notification to agent:', notificationError);
        // Don't fail the request if notification fails
      }

      return res
        .status(200)
        .json({ success: true, data: withdrawal, message: 'Withdrawal approved by admin' });
    } catch (error) {
      console.error('Error in approveWithdrawalByAdmin:', error);
      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ error: error.message });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  public static async rejectWithdrawal(req: Request, res: Response) {
    try {
      const withdrawalId = req.params.id;
      const userId = req.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      if (!withdrawalId || typeof withdrawalId !== 'string') {
        return res.status(400).json({ error: 'Invalid withdrawal ID' });
      }

      // Determine rejector role based on user's role
      let rejectorRole: 'user' | 'company' | 'agent' | 'admin';
      let rejectorId: string;
      
      if (userRole === 'admin') {
        rejectorRole = 'admin';
        rejectorId = userId;
      } else if (userRole === 'agent') {
        rejectorRole = 'agent';
        rejectorId = userId;
      } else {
        if (req.companyId) {
          rejectorRole = 'company';
          rejectorId = req.companyId;
        } else {
          rejectorRole = 'user';
          rejectorId = userId;
        }
      }

      const withdrawal = await WithdrawalService.rejectWithdrawal(
        withdrawalId,
        rejectorId,
        rejectorRole
      );

      // Log withdrawal rejection
      if (req.user) {
        try {
          // Get user email from withdrawal userId
          const user = await User.findById((withdrawal as any).userId).select(
            'email firstName lastName'
          );
          const userEmail = user?.email || 'unknown';

          await LogUtils.logAction(
            'Withdrawal Rejected',
            req.user.email,
            req.user.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
            userEmail,
            'USER',
            user ? `${user.firstName} ${user.lastName}` : null,
            `${req.user.role} ${req.user.email} rejected withdrawal ${withdrawalId}`,
            {
              rejectedAt: new Date(),
              rejectedBy: req.user.email,
              rejectorRole,
              reason: req.body.reason || 'No reason provided',
              amount: (withdrawal as any).amount,
              userName: user ? `${user.firstName} ${user.lastName}` : 'Unknown User',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log withdrawal rejection:', logError);
        }
      }

      return res
        .status(200)
        .json({ success: true, data: withdrawal, message: 'Withdrawal rejected successfully' });
    } catch (error) {
      console.error('Error in rejectWithdrawal:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      if (error instanceof ForbiddenError) {
        return res.status(403).json({ error: error.message });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  public static async getUserPendingWithdrawals(req: Request, res: Response) {
    try {
      const userId = req.userId;
      const companyId = req.companyId;
      
      if (!userId && !companyId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await WithdrawalService.getUserPendingWithdrawals(userId, companyId, page, limit);
      return res.status(200).json({ success: true, data: result, message: 'Pending withdrawals retrieved successfully' });
    } catch (error) {
      console.error('Error getting user pending withdrawals:', error);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }

  public static async getUserWithdrawals(req: Request, res: Response) {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await WithdrawalService.getUserWithdrawals(userId, page, limit);
      return res.status(200).json(result);
    } catch (error) {
      console.error('Error getting user withdrawals:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  public static async getAgentWithdrawals(req: Request, res: Response) {
    try {
      const agentId = req.userId;
      if (!agentId) {
        return res.status(401).json({ error: 'Agent not authenticated' });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await WithdrawalService.getAgentWithdrawals(agentId, page, limit);
      return res.status(200).json(result);
    } catch (error) {
      console.error('Error getting agent withdrawals:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Get pending withdrawals for the authenticated agent
   */
  public static async getAgentPendingWithdrawals(req: Request, res: Response) {
    try {
      const agentId = req.userId;
      if (!agentId) {
        return res.status(401).json({ success: false, message: 'Agent not authenticated' });
      }
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const result = await WithdrawalService.getAgentPendingWithdrawals(agentId, page, limit);
      return res.status(200).json({ success: true, data: result, message: 'Pending withdrawals retrieved successfully' });
    } catch (error) {
      console.error('Error getting pending withdrawals:', error);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }
  /**
   * Admin endpoint to get pending withdrawals for admin approval
   */
  public static async getAdminPendingWithdrawals(req: Request, res: Response) {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const result = await WithdrawalService.getAdminPendingWithdrawals(page, limit);
      return res.status(200).json({ success: true, data: result, message: 'Pending withdrawals for admin retrieved successfully' });
    } catch (error) {
      console.error('Error getting admin pending withdrawals:', error);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }

  // Helper endpoint to get all agents for frontend dropdowns
  public static async getAllAgents(req: Request, res: Response) {
    try {
      const agents = await WithdrawalService.getAllAgentsWithBusinessInfo();
      return res.status(200).json({
        success: true,
        data: agents,
        message: 'Agents retrieved successfully',
      });
    } catch (error) {
      console.error('Error getting agents:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * Admin endpoint to get agent's deposits and withdrawals within a timeframe
   */
  public static async getAgentTransactions(req: Request, res: Response) {
    try {
      const { agentUserId } = req.params;
      const { startDate, endDate, page = '1', limit = '10' } = req.query;

      if (!agentUserId) {
        return res.status(400).json({ error: 'Agent user ID is required' });
      }

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start date and end date are required' });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid date format' });
      }

      if (start > end) {
        return res.status(400).json({ error: 'Start date cannot be after end date' });
      }

      const pageNum = parseInt(page as string) || 1;
      const limitNum = parseInt(limit as string) || 10;

      if (pageNum < 1 || limitNum < 1) {
        return res.status(400).json({ error: 'Page and limit must be positive integers' });
      }

      const result = await WithdrawalService.getAgentTransactions(
        agentUserId,
        start,
        end,
        pageNum,
        limitNum
      );

      return res.status(200).json(result);
    } catch (error) {
      console.error('Error getting agent transactions:', error);

      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }
      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }

      return res.status(500).json({ error: 'Internal server error' });
    }
  }
}
