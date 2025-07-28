import express from 'express';
import authRoute from './auth.routes';
import agentRoute from './agent.routes';
import userRoute from './user.routes';
import companyRoute from './company.routes';
import depositRoutes from './deposit.routes';
import withdrawalRoutes from './withdrawal.routes';
import transactionRoutes from './transaction.routes';
import logRoutes from './log.routes';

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
];

routes.forEach(({ path, route }) => {
  router.use(`/api/${path}`, route);
});

export default router;
