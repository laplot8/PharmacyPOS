import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

/**
 * Secrets that ship as placeholders in `.env.example`. Booting *production* with any of these
 * is a hard failure, not a warning — a deployed pharmacy POS signing JWTs with "dev_access_secret"
 * would let anyone mint an admin token.
 */
const FORBIDDEN_PROD_SECRETS = new Set([
  'change_me_access_secret',
  'change_me_refresh_secret',
  'dev_access_secret',
  'dev_refresh_secret',
  'secret',
  'changeme',
]);

const isProd = (process.env.NODE_ENV ?? 'development') === 'production';

const secret = (name: string) =>
  z
    .string()
    .min(isProd ? 32 : 8, `${name} must be at least ${isProd ? 32 : 8} characters`)
    .refine((v) => !isProd || !FORBIDDEN_PROD_SECRETS.has(v.toLowerCase()), {
      message: `${name} is still set to a known placeholder value — generate a real secret before deploying`,
    });

const csvList = z
  .string()
  .default('')
  .transform((v) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

  JWT_ACCESS_SECRET: secret('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: secret('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  JWT_ISSUER: z.string().default('pharmatech-pos'),
  JWT_AUDIENCE: z.string().default('pharmatech-pos-app'),

  // Comma-separated origins allowed to call the API from a browser. Native apps don't send Origin,
  // so an empty list still works for the mobile client — it only locks down web callers.
  CORS_ORIGINS: csvList,

  BREVO_API_KEY: z.string().default(''),
  BREVO_SENDER_EMAIL: z.string().email().default('no-reply@pharmatechpos.com'),
  BREVO_SENDER_NAME: z.string().default('Pharmatech POS'),

  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),

  // Firebase service account, supplied as one-line JSON or a base64 blob (Render-friendly).
  FIREBASE_SERVICE_ACCOUNT: z.string().default(''),

  OTP_EXPIRES_MIN: z.coerce.number().int().positive().default(10),
  OTP_LENGTH: z.coerce.number().int().min(4).max(10).default(6),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),

  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  // Account lockout
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),

  BOOTSTRAP_ADMIN_EMAIL: z.string().email().default('admin@pharmatech.pk'),
  BOOTSTRAP_ADMIN_PASSWORD: z.string().min(8).default('Admin@12345'),
  BOOTSTRAP_ADMIN_NAME: z.string().default('System Admin'),

  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  GLOBAL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
  // Separate from AUTH_RATE_LIMIT_MAX so exhausting one auth step's budget (e.g. hammering
  // /register) never reads as a shared budget with an unrelated step on the same IP.
  OTP_VERIFY_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  REFRESH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  TWO_FA_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),
  UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  REPORT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  // Deliberately not using the logger here — this runs before the logger is configured.
   
  console.error(`\n[env] Invalid environment configuration:\n${details}\n`);
  process.exit(1);
}

const e = parsed.data;

if (isProd && e.BOOTSTRAP_ADMIN_PASSWORD === 'Admin@12345') {
   
  console.error('\n[env] BOOTSTRAP_ADMIN_PASSWORD is still the documented default — change it before deploying.\n');
  process.exit(1);
}

export const env = {
  nodeEnv: e.NODE_ENV,
  isProd,
  port: e.PORT,

  mongoUri: e.MONGO_URI,

  jwtAccessSecret: e.JWT_ACCESS_SECRET,
  jwtRefreshSecret: e.JWT_REFRESH_SECRET,
  jwtAccessExpiresIn: e.JWT_ACCESS_EXPIRES_IN,
  jwtRefreshExpiresIn: e.JWT_REFRESH_EXPIRES_IN,
  jwtIssuer: e.JWT_ISSUER,
  jwtAudience: e.JWT_AUDIENCE,

  corsOrigins: e.CORS_ORIGINS,

  brevoApiKey: e.BREVO_API_KEY,
  brevoSenderEmail: e.BREVO_SENDER_EMAIL,
  brevoSenderName: e.BREVO_SENDER_NAME,

  cloudinaryCloudName: e.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: e.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: e.CLOUDINARY_API_SECRET,
  cloudinaryEnabled: Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET),

  firebaseServiceAccount: e.FIREBASE_SERVICE_ACCOUNT,
  fcmEnabled: Boolean(e.FIREBASE_SERVICE_ACCOUNT),

  otpExpiresMin: e.OTP_EXPIRES_MIN,
  otpLength: e.OTP_LENGTH,
  otpMaxAttempts: e.OTP_MAX_ATTEMPTS,

  bcryptRounds: e.BCRYPT_ROUNDS,

  loginMaxAttempts: e.LOGIN_MAX_ATTEMPTS,
  loginLockMinutes: e.LOGIN_LOCK_MINUTES,

  bootstrapAdminEmail: e.BOOTSTRAP_ADMIN_EMAIL,
  bootstrapAdminPassword: e.BOOTSTRAP_ADMIN_PASSWORD,
  bootstrapAdminName: e.BOOTSTRAP_ADMIN_NAME,

  authRateLimitMax: e.AUTH_RATE_LIMIT_MAX,
  globalRateLimitMax: e.GLOBAL_RATE_LIMIT_MAX,
  otpVerifyRateLimitMax: e.OTP_VERIFY_RATE_LIMIT_MAX,
  refreshRateLimitMax: e.REFRESH_RATE_LIMIT_MAX,
  twoFaRateLimitMax: e.TWO_FA_RATE_LIMIT_MAX,
  uploadRateLimitMax: e.UPLOAD_RATE_LIMIT_MAX,
  reportRateLimitMax: e.REPORT_RATE_LIMIT_MAX,

  logLevel: e.LOG_LEVEL,
};
