import { Request, Response } from 'express';
import UserService from '../services/user.service';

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
      await UserService.banUserById(userId);
      res.status(200).json({ success: true, message: 'User banned successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to ban user' });
    }
  }

  public static async unbanUser(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.params.id;
      await UserService.unbanUserById(userId);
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
      await UserService.verifyUserById(userId);
      res.status(200).json({ success: true, message: 'User verified successfully' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to verify user' });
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
}
