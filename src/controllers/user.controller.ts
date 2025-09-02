import { Request, Response } from 'express';
import UserService from '../services/user.service';
import LogUtils from '../utils/log.utils';
import User from '../models/user.model';

export default class UserController {
  public static async deleteUserByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.id;
      await UserService.deleteUserById(userId);
      res.status(200).json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to delete user' });
    }
  }

  public static async getAllUsers(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const users = await UserService.getAllUsers(page, limit);
      res.status(200).json(users);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to fetch users' });
    }
  }

  public static async getAllAgents(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const agents = await UserService.getAllAgents(page, limit);
      res.status(200).json(agents);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to fetch agents' });
    }
  }

  public static async banUser(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.id;
      const bannedUser = await UserService.banUserById(userId);

      // Log user ban action
      if (req.user) {
        try {
          const userToLog =
            bannedUser || (await User.findById(userId).select('email firstName lastName role'));

          if (userToLog) {
            await LogUtils.logUserSuspension(
              req.user.email,
              userToLog.email,
              userToLog.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
              `${userToLog.firstName} ${userToLog.lastName}`,
              req.body.reason || 'No reason provided',
              {
                bannedAt: new Date(),
                bannedBy: req.user.email,
                ipAddress: req.ip,
                userAgent: req.get('User-Agent'),
              }
            );
          }
        } catch (logError) {
          console.error('Failed to log user ban:', logError);
        }
      }

      res.status(200).json({ success: true, message: 'User banned successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to ban user' });
    }
  }

  public static async unbanUser(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.id;
      const unbannedUser = await UserService.unbanUserById(userId);

      // Log user unban action
      if (req.user) {
        try {
          const userToLog =
            unbannedUser || (await User.findById(userId).select('email firstName lastName role'));

          if (userToLog) {
            await LogUtils.logAction(
              'User Unbanned',
              req.user.email,
              'ADMIN',
              userToLog.email,
              userToLog.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
              `${userToLog.firstName} ${userToLog.lastName}`,
              `Admin ${req.user.email} unbanned ${userToLog.role} ${userToLog.email}`,
              {
                unbannedAt: new Date(),
                unbannedBy: req.user.email,
                ipAddress: req.ip,
                userAgent: req.get('User-Agent'),
              }
            );
          }
        } catch (logError) {
          console.error('Failed to log user unban:', logError);
        }
      }

      res.status(200).json({ success: true, message: 'User unbanned successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to unban user' });
    }
  }

  public static async getAllBannedUsers(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const users = await UserService.getAllBannedUsers(page, limit);
      res.status(200).json(users);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to fetch banned users' });
    }
  }

  public static async verifyUser(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.id;
      const verifiedUser = await UserService.verifyUserById(userId);

      // Log user verification action
      if (req.user) {
        try {
          const userToLog =
            verifiedUser || (await User.findById(userId).select('email firstName lastName role'));

          if (userToLog) {
            await LogUtils.logUserApproval(
              req.user.email,
              userToLog.email,
              userToLog.role.toUpperCase() as 'ADMIN' | 'USER' | 'AGENT' | 'COMPANY',
              `${userToLog.firstName} ${userToLog.lastName}`,
              {
                verifiedAt: new Date(),
                verifiedBy: req.user.email,
                ipAddress: req.ip,
                userAgent: req.get('User-Agent'),
              }
            );
          }
        } catch (logError) {
          console.error('Failed to log user verification:', logError);
        }
      }

      res.status(200).json({ success: true, message: 'User verified successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to verify user' });
    }
  }

  public static async rejectUser(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.id;
      const { reason } = req.body;
      const rejectedUser = await UserService.rejectUserById(userId, reason);

      res.status(200).json({ success: true, message: 'User rejected successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to reject user' });
    }
  }

  public static async getAllPendingUsers(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const users = await UserService.getAllPendingUsers(page, limit);
      res.status(200).json(users);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to fetch pending users' });
    }
  }

  public static async getAllVerifiedUsers(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const users = await UserService.getAllVerifiedUsers(page, limit);
      res.status(200).json(users);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to fetch verified users' });
    }
  }

  public static async getAllInvestors(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await UserService.getAllInvestors(page, limit);

      res.status(200).json(result);
    } catch (error: any) {
      console.error('Error fetching investors:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch investors',
      });
    }
  }

  public static async getUserStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await UserService.getUserStats();
      res.status(200).json({ success: true, data: stats });
    } catch (error: any) {
      console.error('Error fetching user stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch user statistics',
      });
    }
  }
}
