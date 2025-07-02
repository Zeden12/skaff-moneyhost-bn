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
}
