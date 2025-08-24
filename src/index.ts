import express, { Express } from 'express';
import { scheduleGlobalPeriodStatusUpdate } from './utils/scheduler.utils';
import mongoose from 'mongoose';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import router from './routes/index';
import config from './config/env.config';

const app: Express = express();

app.use(cors({ origin: config.clientUrl, credentials: true }));
app.options('*', cors({ origin: config.clientUrl, credentials: true }));

app.use(morgan('dev'));
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));

app.use(router);

mongoose
  .connect(config.mongoUri)
  .then(() => {
    console.log('Connected to MongoDB');

    // Start scheduled tasks
    scheduleGlobalPeriodStatusUpdate();

    // Start the server
    app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
    });
  })
  .catch((error) => {
    console.error('MongoDB connection error:', error);
  });
