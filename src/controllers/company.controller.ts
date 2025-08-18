import { Request, Response } from 'express';
import CompanyService from '../services/company.service';
import config from '../config/env.config';
import LogService from '../services/log.service';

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

      // Log the company creation
      await LogService.createLog({
        actionType: 'company_created',
        message: `Company ${name} created by admin`,
        performedBy: {
          email: req.user?.email || 'system',
          role: 'ADMIN',
        },
        target: {
          email: email,
          role: 'COMPANY',
          name: name,
        },
        details: {
          companyId: company._id,
          companyName: name,
          companyEmail: email,
        },
      });

      res.status(201).json({
        success: true,
        message: 'Company created successfully',
        data: { company },
      });
    } catch (error: any) {
      console.error('Error creating company:', error);

      // Handle specific error cases
      if (error.message === 'Company with this email already exists') {
        res.status(409).json({
          success: false,
          error: 'Company with this email already exists',
        });
        return;
      }

      // Handle validation errors
      if (error.name === 'ValidationError') {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: error.message,
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to create company',
      });
    }
  }

  public static async getAllCompanies(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await CompanyService.getAllCompanies(page, limit);

      res.status(200).json(result);
    } catch (error: any) {
      console.error('Error fetching companies:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch companies',
      });
    }
  }

  public static async getAllAvailableShares(req: Request, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await CompanyService.getAllAvailableShares(page, limit);

      res.status(200).json(result);
    } catch (error: any) {
      console.error('Error fetching available shares:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch available shares',
      });
    }
  }
}
