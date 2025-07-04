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
}
