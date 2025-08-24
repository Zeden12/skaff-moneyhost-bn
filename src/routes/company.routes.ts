import express from 'express';
import CompanyController from '../controllers/company.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';
import { validateCreateCompany } from '../validations/company.validation';

const router = express.Router();

router.get('/', protect, isAdmin, CompanyController.getAllCompanies);

router.get('/shares', protect, isAdmin, CompanyController.getAllAvailableShares);

// POST /api/company - Create company by admin
router.post('/', protect, isAdmin, validateCreateCompany, CompanyController.createCompanyByAdmin);

export default router;
