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

// Function to get optional environment variables with default
const getOptionalEnvVar = (key: string, defaultValue: string = ''): string => {
  return process.env[key] || defaultValue;
};

// Define all environment variables used in the application
const config = {
  port: getRequiredEnvVar('PORT'),
  mongoUri: getRequiredEnvVar('MONGO_URI'),
  jwtSecret: getRequiredEnvVar('JWT_SECRET'),
  environment: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',

  // Email configuration
  emailHost: getOptionalEnvVar('EMAIL_HOST', 'smtp.gmail.com'),
  emailPort: getOptionalEnvVar('EMAIL_PORT', '587'),
  emailSecure: getOptionalEnvVar('EMAIL_SECURE', 'false'),
  emailFromName: getOptionalEnvVar('EMAIL_FROM_NAME', 'Skaff Money Host'),

  emailUser: getRequiredEnvVar('EMAIL_USER'),
  emailPassword: getRequiredEnvVar('EMAIL_PASSWORD'),
  emailFromAddress: getRequiredEnvVar('EMAIL_FROM_ADDRESS'),

  // Client URL for password reset links
  clientUrl: getOptionalEnvVar('CLIENT_URL', 'http://localhost:3001'),

  // Password reset token expiration time in minutes
  passwordResetExpires: getOptionalEnvVar('PASSWORD_RESET_EXPIRES', '60'),

  // Default password for companies
  companyPassword: getRequiredEnvVar('COMPANY_PASS'),
  // Maximum transfer amount before VIP approval is required
  maxTransfer: parseInt(getOptionalEnvVar('MAX_TRANSFER', '1000000'), 10),
};

export default config;
