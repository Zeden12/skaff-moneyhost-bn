import { Request, Response } from 'express';
import DepositService from '../services/deposit.service';
import { ForbiddenError } from '../errors/forbidden.error';
import { ValidationError } from '../errors/validation.error';
import { NotFoundError } from '../errors/notfound.error';
import LogUtils from '../utils/log.utils';
import User from '../models/user.model';
import Company from '../models/company.model';
import NotificationService from '../services/notification.service';

export default class DepositController {
  public static async createDeposit(req: Request, res: Response) {
    try {
      const userId = req.userId;
      const companyId = req.companyId;
      
      if (!userId && !companyId) {
        return res.status(401).json({ error: 'User or Company not authenticated' });
      }

      const { agentUserId, amount } = req.body;

      const deposit = await DepositService.createDeposit({ 
        userId, 
        companyId, 
        agentUserId, 
        amount 
      });

      // Send notification to agent about deposit request
      try {
        const depositorName = req.user 
          ? `${req.user.firstName} ${req.user.lastName}` 
          : req.company?.name || 'Unknown User';

        await NotificationService.notifyDepositRequest(agentUserId, {
          amount,
          userName: depositorName,
          depositId: (deposit as any)._id.toString(),
        });

      } catch (notificationError) {
        console.error('❌ DepositController: Failed to send deposit request notification:', notificationError);
        // Don't fail the deposit creation if notification fails
      }

      // Log deposit creation
      if (req.user || req.company) {
        try {
          // Get agent email from agentUserId
          const agent = await User.findById(agentUserId).select('email firstName lastName');
          const agentEmail = agent?.email || 'unknown';

          const depositorEmail = req.user?.email || req.company?.email || 'unknown';
          const depositorName = req.user 
            ? `${req.user.firstName} ${req.user.lastName}` 
            : req.company?.name || 'Unknown';

          await LogUtils.logDepositCreation(
            depositorEmail,
            agentEmail,
            amount,
            (deposit as any)._id.toString(),
            {
              createdAt: new Date(),
              agentName: agent ? `${agent.firstName} ${agent.lastName}` : 'Unknown Agent',
              depositorName,
              depositorType: req.user ? 'user' : 'company',
              ipAddress: req.ip,
              userAgent: req.get('User-Agent'),
            }
          );
        } catch (logError) {
          console.error('Failed to log deposit creation:', logError);
        }
      }

      return res
        .status(201)
        .json({ success: true, data: deposit, message: 'Deposit initiated successfully' });
    } catch (error) {
      console.error('Error creating deposit:', error);

      if (error instanceof ValidationError) {
        return res.status(400).json({ error: error.message });
      }
      if (error instanceof NotFoundError) {
        return res.status(404).json({ error: error.message });
      }

      return res.status(500).json({ error: (error as Error).message || 'Internal server error' });
    }
  }

  public static async approveDeposit(req: Request, res: Response) {
    try {
      const depositId = req.params.id;
      const agentUserId = req.userId;

      if (!agentUserId) {
        return res.status(401).json({ error: 'Agent not authenticated' });
      }

      if (!depositId || typeof depositId !== 'string') {
        return res.status(400).json({ error: 'Invalid deposit ID' });
      }

      const deposit = await DepositService.approveDeposit({ depositId, agentUserId });

      // Log deposit approval
      // if (req.user) {
      //   try {
      //     // Get depositor info (user or company)
      //     let depositorEmail = 'unknown';
      //     let depositorName = 'Unknown';
          
      //     if ((deposit as any).userId) {
      //       const user = await User.findById((deposit as any).userId).select(
      //         'email firstName lastName'
      //       );
      //       depositorEmail = user?.email || 'unknown';
      //       depositorName = user ? `${user.firstName} ${user.lastName}` : 'Unknown User';
      //     } else if ((deposit as any).companyId) {
      //       const company = await Company.findById((deposit as any).companyId).select(
      //         'email name'
      //       );
      //       depositorEmail = company?.email || 'unknown';
      //       depositorName = company?.name || 'Unknown Company';
      //     }

      //     // await LogUtils.logDepositApproval(
      //     //   req.user.email,
      //     //   req.user.role.toUpperCase() as 'ADMIN' | 'AGENT',
      //     //   depositorEmail,
      //     //   (deposit as any).amount,
      //     //   depositId,
      //     //   {
      //     //     approvedAt: new Date(),
      //     //     depositorName,
      //     //     depositorType: (deposit as any).userId ? 'user' : 'company',
      //     //     ipAddress: req.ip,
      //     //     userAgent: req.get('User-Agent'),
      //     //   }
      //     // );
      //   } catch (logError) {
      //     console.error('Failed to log deposit approval:', logError);
      //   }
      // }

      // Send notification to user/company
      try {
        console.log('🔔 DepositController: Preparing to send deposit approval notification');
        let subscriberId: string;
        let subscriberName: string;
        let subscriberEmail: string | undefined;

        if ((deposit as any).userId) {
          const user = await User.findById((deposit as any).userId).select('firstName lastName email');
          subscriberId = (deposit as any).userId.toString();
          subscriberName = user ? `${user.firstName} ${user.lastName}` : 'User';
          subscriberEmail = user?.email;
          console.log('👤 DepositController: Notifying user:', { subscriberId, subscriberName, subscriberEmail });
        } else if ((deposit as any).companyId) {
          const company = await Company.findById((deposit as any).companyId).select('name email');
          subscriberId = (deposit as any).companyId.toString();
          subscriberName = company?.name || 'Company';
          subscriberEmail = company?.email;
          console.log('🏢 DepositController: Notifying company:', { subscriberId, subscriberName, subscriberEmail });
        } else {
          throw new Error('No user or company ID found in deposit');
        }

        console.log('📤 DepositController: Calling NotificationService.notifyDepositApproved with:', {
          subscriberId,
          amount: (deposit as any).amount.toString(),
          userName: subscriberName,
          depositId: depositId,
        });

        await NotificationService.notifyDepositApproved(subscriberId, {
          amount: (deposit as any).amount,
          userName: subscriberName,
          depositId: depositId,
        });

        console.log('✅ DepositController: Deposit approval notification sent successfully');
      } catch (notificationError) {
        console.error('❌ DepositController: Failed to send deposit approval notification:', notificationError);
        // Don't fail the request if notification fails
      }

      return res
        .status(200)
        .json({ success: true, data: deposit, message: 'Deposit approved successfully' });
    } catch (error) {
      console.error('Error in approveDeposit:', error);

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

  /**
   * Get pending deposits for the authenticated user
   */
  public static async getUserPendingDeposits(req: Request, res: Response) {
    try {
      const userId = req.userId;
      const companyId = req.companyId;
      
      if (!userId && !companyId) {
        return res.status(401).json({ success: false, message: 'User not authenticated' });
      }
      
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const result = await DepositService.getUserPendingDeposits(userId, companyId, page, limit);
      res.status(200).json({ success: true, data: result, message: 'Pending deposits retrieved successfully' });
    } catch (error) {
      console.error('Error getting user pending deposits:', error);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }

    /**
   * Get pending deposits for the authenticated agent
   */
  public static async getAgentPendingDeposits(req: Request, res: Response) {
    try {
      const agentId = req.userId;
      if (!agentId) {
        return res.status(401).json({ success: false, message: 'Agent not authenticated' });
      }
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const result = await DepositService.getAgentPendingDeposits(agentId, page, limit);
      res.status(200).json({ success: true, data: result, message: 'Pending deposits retrieved successfully' });
    } catch (error) {
      console.error('Error getting pending deposits:', error);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }
}
