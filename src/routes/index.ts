import express from 'express';
import authRoute from './auth.routes';
import agentRoute from './agent.routes';
import userRoute from './user.routes';
import companyRoute from './company.routes';
import depositRoutes from './deposit.routes';
import withdrawalRoutes from './withdrawal.routes';
import transactionRoutes from './transaction.routes';
import logRoutes from './log.routes';
import investmentRoundRoutes from './investment-round.routes';
import userInvestmentRoutes from './user-investment.routes';
import globalInvestmentPeriodRoutes from './global-investment-period.routes';
import walletRoutes from './wallet.routes';
import companySavingsRoutes from './company-savings.routes';
import companySavingsWithdrawalRoutes from './company-savings-withdrawal.routes';
import adminInvestmentRoutes from './admin-investment.routes';
import adminDashboardRoutes from './admin-dashboard.routes';
import otpRoutes from './otp.routes';

const router = express.Router();

const routes = [
  { path: 'auth', route: authRoute },
  { path: 'agent', route: agentRoute },
  { path: 'user', route: userRoute },
  { path: 'company', route: companyRoute },
  { path: 'deposit', route: depositRoutes },
  { path: 'withdrawal', route: withdrawalRoutes },
  { path: 'transaction', route: transactionRoutes },
  { path: 'logs', route: logRoutes },
  { path: 'investment-rounds', route: investmentRoundRoutes },
  { path: 'investments', route: userInvestmentRoutes },
  { path: 'global-periods', route: globalInvestmentPeriodRoutes },
  { path: 'wallet', route: walletRoutes },
  { path: 'company-savings', route: companySavingsRoutes },
  { path: 'company-savings-withdrawal', route: companySavingsWithdrawalRoutes },
  { path: 'admin/investments', route: adminInvestmentRoutes },
  { path: 'admin', route: adminDashboardRoutes },
  { path: 'otp', route: otpRoutes },
];

routes.forEach(({ path, route }) => {
  router.use(`/api/${path}`, route);
});

export default router;
