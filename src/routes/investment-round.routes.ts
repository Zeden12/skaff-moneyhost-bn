import { Router } from 'express';
import { InvestmentRoundController } from '../controllers/investment-round.controller';
import { protect, isAdmin } from '../middleware/auth.middleware';
import {
  validateCreateInvestmentRound,
  validateUpdateInvestmentRound,
  validateInvestmentRoundQuery,
} from '../validations/investment-round.validation';

const router = Router();

router.post(
  '/',
  protect,
  isAdmin,
  validateCreateInvestmentRound,
  InvestmentRoundController.createInvestmentRound
);

router.get(
  '/',
  protect,
  validateInvestmentRoundQuery,
  InvestmentRoundController.getInvestmentRounds
);

router.get('/active', protect, InvestmentRoundController.getActiveInvestmentRound);

router.get('/:roundId', protect, InvestmentRoundController.getInvestmentRoundById);

router.put(
  '/:roundId',
  protect,
  isAdmin,
  validateUpdateInvestmentRound,
  InvestmentRoundController.updateInvestmentRound
);

router.delete('/:roundId', protect, isAdmin, InvestmentRoundController.deleteInvestmentRound);

router.put('/:roundId/share-price', protect, isAdmin, InvestmentRoundController.updateSharePrice);

router.get('/:roundId/stats', protect, isAdmin, InvestmentRoundController.getInvestmentRoundStats);

router.post(
  '/update-statuses',
  protect,
  isAdmin,
  InvestmentRoundController.updateInvestmentRoundStatuses
);

router.get('/companies/:companyId', protect, InvestmentRoundController.getCompanyInvestmentRounds);

router.get(
  '/companies/:companyId/stats',
  protect,
  isAdmin,
  InvestmentRoundController.getCompanyInvestmentStats
);

export default router;
