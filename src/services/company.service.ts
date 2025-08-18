import bcrypt from 'bcryptjs';
import Company from '../models/company.model';
import Wallet from '../models/wallet.model';
import InvestmentRound from '../models/investment-round.model';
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

  public static async getAllCompanies(page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      const [companies, total] = await Promise.all([
        Company.find()
          .select('-password')
          .populate('wallet', 'balance')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 }),
        Company.countDocuments(),
      ]);

      // Get share information for each company from investment rounds
      const companiesWithShares = await Promise.all(
        companies.map(async (company) => {
          const investmentRounds = await InvestmentRound.find({ companyId: company._id });
          const totalShares = investmentRounds.reduce((sum, round) => sum + round.totalShares, 0);
          const availableShares = investmentRounds.reduce(
            (sum, round) => sum + round.availableShares,
            0
          );
          const soldShares = investmentRounds.reduce((sum, round) => sum + round.soldShares, 0);

          return {
            ...company.toObject(),
            shareInfo: {
              totalShares,
              availableShares,
              soldShares,
              totalInvestmentRounds: investmentRounds.length,
              activeRounds: investmentRounds.filter((round) => round.status === 'active').length,
            },
          };
        })
      );

      return {
        success: true,
        data: companiesWithShares,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        total,
      };
    } catch (error) {
      throw error;
    }
  }

  public static async getAllAvailableShares(page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      const [investmentRounds, total] = await Promise.all([
        InvestmentRound.find({
          availableShares: { $gt: 0 },
          status: 'active',
        })
          .populate('companyId', 'name type location email')
          .skip(skip)
          .limit(limit)
          .sort({ createdAt: -1 }),
        InvestmentRound.countDocuments({
          availableShares: { $gt: 0 },
          status: 'active',
        }),
      ]);

      return {
        success: true,
        data: investmentRounds,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        total,
      };
    } catch (error) {
      throw error;
    }
  }
}
