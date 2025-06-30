import express from 'express';
import authRoute from './auth.routes';

const router = express.Router();

const routes = [{ path: 'auth', route: authRoute }];

routes.forEach(({ path, route }) => {
  router.use(`/api/${path}`, route);
});

export default router;
