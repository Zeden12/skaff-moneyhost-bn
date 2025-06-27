import bcrypt from 'bcryptjs';
import User, { IUser } from '../models/user.model';

export interface IUserRegistrationData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  photoUrl?: string;
}

export default class AuthService {
  public static async registerUser(userData: IUserRegistrationData): Promise<IUser> {
    try {
      const existingUser = await User.findOne({ email: userData.email });
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(userData.password, salt);

      const user = await User.create({
        ...userData,
        password: hashedPassword,
      });

      return user;
    } catch (error) {
      throw error;
    }
  }
}
