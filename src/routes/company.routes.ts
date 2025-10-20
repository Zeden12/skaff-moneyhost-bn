import express from 'express';
import CompanyController from '../controllers/company.controller';
import { protect, isAdmin, protectCompany } from '../middleware/auth.middleware';
import { requireOTP } from '../middleware/otp.middleware';
import { validateCreateCompany } from '../validations/company.validation';

const router = express.Router();

router.get('/', protect, isAdmin, CompanyController.getAllCompanies);

router.get('/shares', protect, isAdmin, CompanyController.getAllAvailableShares);

// POST /api/company - Create company by admin
router.post('/', protect, isAdmin, validateCreateCompany, CompanyController.createCompanyByAdmin);

// PUT /api/company/:id - Update company by admin
router.put('/:id', protect, isAdmin, CompanyController.updateCompanyByAdmin);

// DELETE /api/company/:id - Delete company by admin
router.delete('/:id', protect, isAdmin, requireOTP('delete-company'), CompanyController.deleteCompanyByAdmin);

// Company Dashboard Routes
// GET /api/company/dashboard - Get company dashboard data
router.get('/dashboard', protectCompany, CompanyController.getCompanyDashboard);

// GET /api/company/payouts/upcoming - Get upcoming payouts for company investors
router.get('/payouts/upcoming', protectCompany, CompanyController.getCompanyUpcomingPayouts);

// GET /api/company/transactions/recent - Get recent transactions for the company
router.get('/transactions/recent', protectCompany, CompanyController.getCompanyRecentTransactions);
// GET /api/company/shares - Get investment options (shares) for the current round
router.get('/shares/current', protectCompany, CompanyController.getCompanyShares);
// GET /api/company/investments/summary - Get totals and per-investor breakdown
router.get('/investments/summary', protectCompany, CompanyController.getCompanyInvestmentSummary);
// GET /api/company/investments/all - Get all company investments (both upcoming and past payouts)
router.get('/investments/all', protectCompany, CompanyController.getCompanyAllInvestments);

export default router;
