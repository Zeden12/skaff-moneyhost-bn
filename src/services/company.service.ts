import bcrypt from 'bcryptjs';
import Company from '../models/company.model';
import Wallet from '../models/wallet.model';
import { Types } from 'mongoose';

export default class CompanyService {
  public static async createCompanyByAdmin({
    name,
    type,
    location,
    email,
    password,
  }: {
    name: string;
    type: string;
    location: string;
    email: string;
    password: string;
  }) {
    try {
      // Check if company with this email already exists
      const existingCompany = await Company.findOne({ email });
      if (existingCompany) {
        throw new Error('Company with this email already exists');
      }

      // Hash the password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      // Create company with hashed password
      const company = await Company.create({
        name,
        type,
        location,
        email,
        password: hashedPassword,
      });

      // Create wallet for the company and link it
      const wallet = await Wallet.create({
        ownerType: 'company',
        ownerId: company._id,
        balance: 0,
      });

      company.wallet = wallet._id as Types.ObjectId;
      await company.save();

      // Remove password from returned company object
      const { password: _, ...companyWithoutPassword } = company.toObject();

      return companyWithoutPassword;
    } catch (error) {
      throw error;
    }
  }
}
