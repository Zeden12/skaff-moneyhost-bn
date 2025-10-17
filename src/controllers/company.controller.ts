import { Request, Response } from 'express';
import CompanyService from '../services/company.service';
import config from '../config/env.config';
import LogService from '../services/log.service';
import { Types } from 'mongoose';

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

  /**
   * Get company dashboard data
   */
  public static async getCompanyDashboard(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;

      if (!companyId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required',
        });
        return;
      }

      const dashboardData = await CompanyService.getCompanyDashboard(new Types.ObjectId(companyId));

      res.status(200).json({
        success: true,
        message: 'Company dashboard data retrieved successfully',
        data: dashboardData,
      });
    } catch (error: any) {
      console.error('Error getting company dashboard:', error);

      if (error.message === 'Company not found') {
        res.status(404).json({
          success: false,
          error: 'Company not found',
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve dashboard data',
      });
    }
  }

  /**
   * Get upcoming payouts for company investors
   */
  public static async getCompanyUpcomingPayouts(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      const limit = parseInt(req.query.limit as string) || 5;
      
      if (!companyId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required',
        });
        return;
      }

      const upcomingPayouts = await CompanyService.getCompanyUpcomingPayouts(new Types.ObjectId(companyId), limit);

      res.status(200).json({
        success: true,
        message: 'Upcoming payouts retrieved successfully',
        data: {
          payouts: upcomingPayouts,
          count: upcomingPayouts.length
        },
      });
    } catch (error: any) {
      console.error('Error getting upcoming payouts:', error);

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve upcoming payouts',
      });
    }
  }

  /**
   * Get recent transactions for the company
   */
  public static async getCompanyRecentTransactions(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      const limit = parseInt(req.query.limit as string) || 5;
      
      if (!companyId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required',
        });
        return;
      }

      const recentTransactions = await CompanyService.getCompanyRecentTransactions(new Types.ObjectId(companyId), limit);

      res.status(200).json({
        success: true,
        message: 'Recent transactions retrieved successfully',
        data: {
          transactions: recentTransactions,
          count: recentTransactions.length
        },
      });
    } catch (error: any) {
      console.error('Error getting recent transactions:', error);

      if (error.message === 'Company not found') {
        res.status(404).json({
          success: false,
          error: 'Company not found',
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve recent transactions',
      });
    }
  }
  /**
   * Get investment options (shares) for the current round
   */
  public static async getCompanyShares(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const sharesData = await CompanyService.getCompanyShares(new Types.ObjectId(companyId));
      res.status(200).json({
        success: true,
        message: 'Company shares retrieved successfully',
        data: sharesData,
      });
    } catch (error: any) {
      console.error('Error getting company shares:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve company shares' });
    }
  }
  /**
   * Get investment summary (totals and per-investor) for active global period
   */
  public static async getCompanyInvestmentSummary(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      if (!companyId) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const summary = await CompanyService.getCompanyInvestmentSummary(new Types.ObjectId(companyId));
      res.status(200).json({
        success: true,
        message: 'Company investment summary retrieved successfully',
        data: summary
      });
    } catch (error: any) {
      console.error('Error getting company investment summary:', error);
      res.status(500).json({ success: false, error: 'Failed to retrieve investment summary' });
    }
  }

  /**
   * Get all company investments for interest payout management (both upcoming and past)
   */
  public static async getCompanyAllInvestments(req: Request, res: Response): Promise<void> {
    try {
      const companyId = req.companyId;
      
      if (!companyId) {
        res.status(401).json({
          success: false,
          error: 'Authentication required',
        });
        return;
      }

      const allInvestments = await CompanyService.getCompanyAllInvestments(new Types.ObjectId(companyId));

      // Separate upcoming and past investments
      const upcomingInvestments = allInvestments.filter(inv => inv.status === 'upcoming');
      const pastInvestments = allInvestments.filter(inv => inv.status === 'paid');

      res.status(200).json({
        success: true,
        message: 'All company investments retrieved successfully',
        data: {
          all: allInvestments,
          upcoming: upcomingInvestments,
          past: pastInvestments,
          counts: {
            total: allInvestments.length,
            upcoming: upcomingInvestments.length,
            past: pastInvestments.length
          }
        },
      });
    } catch (error: any) {
      console.error('Error getting all company investments:', error);

      res.status(500).json({
        success: false,
        error: 'Failed to retrieve company investments',
      });
    }
  }

  public static async updateCompanyByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, type, location, email } = req.body;

      const company = await CompanyService.updateCompanyByAdmin(id, {
        name,
        type,
        location,
        email,
      });

      // Log the company update
      await LogService.createLog({
        actionType: 'company_updated',
        message: `Company ${company.name} updated by admin`,
        performedBy: {
          email: req.user?.email || 'system',
          role: 'ADMIN',
        },
        target: {
          email: company.email,
          role: 'COMPANY',
          name: company.name,
        },
        details: {
          companyId: company._id,
          companyName: company.name,
          companyEmail: company.email,
        },
      });

      res.status(200).json({
        success: true,
        message: 'Company updated successfully',
        data: { company },
      });
    } catch (error: any) {
      console.error('Error updating company:', error);

      // Handle specific error cases
      if (error.message === 'Company not found') {
        res.status(404).json({
          success: false,
          error: 'Company not found',
        });
        return;
      }

      if (error.message === 'Company with this email already exists') {
        res.status(409).json({
          success: false,
          error: 'Company with this email already exists',
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to update company',
      });
    }
  }

  public static async deleteCompanyByAdmin(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const result = await CompanyService.deleteCompanyByAdmin(id);

      // Log the company deletion
      await LogService.createLog({
        actionType: 'company_deleted',
        message: `Company deleted by admin`,
        performedBy: {
          email: req.user?.email || 'system',
          role: 'ADMIN',
        },
        target: {
          email: null,
          role: 'COMPANY',
          name: null,
        },
        details: {
          companyId: id,
        },
      });

      res.status(200).json(result);
    } catch (error: any) {
      console.error('Error deleting company:', error);

      // Handle specific error cases
      if (error.message === 'Company not found') {
        res.status(404).json({
          success: false,
          error: 'Company not found',
        });
        return;
      }

      if (error.message.includes('Cannot delete company with existing shares')) {
        res.status(400).json({
          success: false,
          error: error.message,
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: 'Failed to delete company',
      });
    }
  }
}
