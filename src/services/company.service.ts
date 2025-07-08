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
    const company = await Company.create({ name, type, location, email, password });
    // Create wallet for the company and link it
    const wallet = await Wallet.create({ ownerType: 'company', ownerId: company._id, balance: 0 });
    company.wallet = wallet._id as Types.ObjectId;
    await company.save();
    return company;
  }
}
