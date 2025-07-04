import { Request, Response } from 'express';
import CompanyService from '../services/company.service';
import config from '../config/env.config';

export default class CompanyController {
  public static async createCompanyByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { name, type, location, email } = req.body;
      const password = config.companyPassword;
      const company = await CompanyService.createCompanyByAdmin({
        name,
        type,
        location,
        email,
        password,
      });
      res.status(201).json({ success: true, data: company });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to create company' });
    }
  }
}
