import express from 'express';
import CompanyController from '../controllers/company.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';

const router = express.Router();

router.post('/', protect, isAdmin, CompanyController.createCompanyByAdmin);

export default router;
