import express from 'express';
import authRoute from './auth.routes';
import agentRoute from './agent.routes';
import userRoute from './user.routes';
import companyRoute from './company.routes';

const router = express.Router();

const routes = [
  { path: 'auth', route: authRoute },
  { path: 'agent', route: agentRoute },
  { path: 'user', route: userRoute },
  { path: 'company', route: companyRoute },
];

routes.forEach(({ path, route }) => {
  router.use(`/api/${path}`, route);
});

export default router;
