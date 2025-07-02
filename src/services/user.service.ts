import User from '../models/user.model';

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
}
