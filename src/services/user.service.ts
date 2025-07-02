import User from '../models/user.model';

export default class UserService {
  public static async deleteUserById(userId: string) {
    return User.findByIdAndDelete(userId);
  }
}
