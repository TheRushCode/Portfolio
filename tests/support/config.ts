import crypto from 'node:crypto';
import type { Config } from '../../backend/src/config.js';
export const config: Config = {
  NODE_ENV: 'test',
  PORT: 5099,
  MONGODB_URI: 'unused-test-only',
  FRONTEND_URL: 'http://localhost:5188',
  PUBLIC_SITE_URL: 'http://localhost:5188',
  JWT_ACCESS_SECRET: crypto.randomBytes(32).toString('hex'),
  JWT_REFRESH_SECRET: crypto.randomBytes(32).toString('hex'),
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  GITHUB_USERNAME: 'TheRushCode',
  EMAIL_FROM_NAME: 'TheRushCode',
  LOG_LEVEL: 'silent',
};
export const testEmail = 'admin@example.test';
export const testPassword = 'TestingSecurePassword123';
