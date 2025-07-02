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
}
