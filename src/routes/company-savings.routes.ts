import express from 'express';
import CompanySavingsController from '../controllers/company-savings.controller';
import { protectCompany } from '../middleware/auth.middleware';
import {
  validateCreateSavings,
  validateGetSavingsHistory,
} from '../validations/company-savings.validation';

const router = express.Router();

// Apply company authentication to all routes
router.use(protectCompany);

// POST /api/company-savings/save - Company saves money
router.post('/save', validateCreateSavings, CompanySavingsController.saveMoney);

// GET /api/company-savings/balance - Get savings balance
router.get('/balance', CompanySavingsController.getSavingsBalance);

// GET /api/company-savings/history - Get savings history
router.get('/history', validateGetSavingsHistory, CompanySavingsController.getSavingsHistory);

// GET /api/company-savings/summary - Get savings summary
router.get('/summary', CompanySavingsController.getSavingsSummary);

export default router;
