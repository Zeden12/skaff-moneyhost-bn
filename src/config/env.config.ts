import dotenv from 'dotenv';

dotenv.config();

// Function to get required environment variables or throw error
const getRequiredEnvVar = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Environment variable ${key} is required but not provided`);
  }
  return value;
};

// Define all environment variables used in the application
const config = {
  port: getRequiredEnvVar('PORT'),
  mongoUri: getRequiredEnvVar('MONGO_URI'),
  jwtSecret: getRequiredEnvVar('JWT_SECRET'),
  environment: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
};

export default config;
