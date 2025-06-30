import express from 'express';
import authRoute from './auth.routes';
import agentRoute from './agent.routes';

const router = express.Router();

const routes = [
  { path: 'auth', route: authRoute },
  { path: 'agents', route: agentRoute },
];

routes.forEach(({ path, route }) => {
  router.use(`/api/${path}`, route);
});

export default router;
