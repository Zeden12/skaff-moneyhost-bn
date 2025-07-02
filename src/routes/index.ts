import express from 'express';
import authRoute from './auth.routes';
import agentRoute from './agent.routes';
import userRoute from './user.routes';

const router = express.Router();

const routes = [
  { path: 'auth', route: authRoute },
  { path: 'agents', route: agentRoute },
  { path: 'users', route: userRoute },
];

routes.forEach(({ path, route }) => {
  router.use(`/api/${path}`, route);
});

export default router;
