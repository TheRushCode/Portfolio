import 'dotenv/config';
import { z } from 'zod';
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1),
  FRONTEND_URL: z.url().default('http://localhost:5173'),
  PUBLIC_SITE_URL: z.url().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ADMIN_EMAIL: z.email().optional(),
  GATEWAY_SECRET: z.string().min(32).optional(),
  JWT_ACCESS_EXPIRY: z
    .string()
    .regex(/^\d+[smhd]$/)
    .default('15m'),
  JWT_REFRESH_EXPIRY: z
    .string()
    .regex(/^\d+[smhd]$/)
    .default('7d'),
  BREVO_API_KEY: z.string().optional(),
  EMAIL_FROM: z.email().optional(),
  EMAIL_FROM_NAME: z.string().default('TheRushCode'),
  CONTACT_NOTIFICATION_EMAIL: z.email().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  GITHUB_USERNAME: z
    .string()
    .regex(/^[a-zA-Z0-9-]+$/)
    .default('TheRushCode'),
  GITHUB_TOKEN: z.string().optional(),
  LOG_LEVEL: z.enum(['silent', 'fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});
export type Config = z.infer<typeof schema>;
export function readConfig(): Config {
  const result = schema.safeParse(
    Object.fromEntries(Object.entries(process.env).filter(([, value]) => value !== '')),
  );
  if (!result.success)
    throw new Error(
      'Invalid environment configuration: ' +
        result.error.issues.map((issue) => issue.path.join('.') + ' ' + issue.message).join(', '),
    );
  if (
    result.data.NODE_ENV === 'production' &&
    (!result.data.FRONTEND_URL.startsWith('https://') ||
      !result.data.PUBLIC_SITE_URL.startsWith('https://'))
  )
    throw new Error('Production frontend URLs must use HTTPS');
  if (result.data.JWT_ACCESS_SECRET === result.data.JWT_REFRESH_SECRET)
    throw new Error('Access and refresh secrets must differ');
  if (
    durationSeconds(result.data.JWT_ACCESS_EXPIRY) < 60 ||
    durationSeconds(result.data.JWT_ACCESS_EXPIRY) > 3600
  )
    throw new Error('Access lifetime must be between 1 minute and 1 hour');
  if (
    durationSeconds(result.data.JWT_REFRESH_EXPIRY) < 3600 ||
    durationSeconds(result.data.JWT_REFRESH_EXPIRY) > 30 * 86400
  )
    throw new Error('Refresh lifetime must be between 1 hour and 30 days');
  if (result.data.NODE_ENV === 'production' && !result.data.GATEWAY_SECRET)
    throw new Error('Set GATEWAY_SECRET on the API and Vercel gateway');
  return result.data;
}
export function durationSeconds(value: string) {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error('Use a duration such as 15m or 7d');
  return Number(match[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[match[2] as 's' | 'm' | 'h' | 'd'];
}
