/**
 * Validates environment variables at startup so the API never runs with missing or insecure
 * configuration. Environments are strictly separated: development, test, staging, production.
 */
export type AppEnvName = 'development' | 'test' | 'staging' | 'production';

export interface AppEnv {
  NODE_ENV: 'development' | 'production' | 'test';
  APP_ENV: AppEnvName;
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  ACCESS_TOKEN_TTL_SECONDS: number;
  REFRESH_TOKEN_TTL_DAYS: number;
  /** 32-byte key (hex) for encrypting MFA secrets at rest. */
  MFA_ENCRYPTION_KEY: string;
  /** Key for signing private media URLs. */
  MEDIA_SIGNING_KEY: string;
  /** Shared with the web server: its server-side requests may name the visitor's IP for rate limiting. */
  INTERNAL_API_KEY: string;
  CORS_ORIGINS: string[];
  WEB_URL: string;
  /** Public base URL of this API (for links in mails, e.g. one-click unsubscribe). Default: WEB_URL + /api. */
  API_PUBLIC_URL: string;
  PUBLIC_URL: string;
  COOKIE_SECURE: boolean;
  UPLOAD_DIR: string;
  MAX_FILE_SIZE: number;
  MAX_IMAGES_PER_PROPERTY: number;
  STORAGE_QUOTA_MB: number;
  RATE_LIMIT_PER_MINUTE: number;
  MAX_NEW_LISTINGS_PER_DAY: number;
  LISTING_TTL_DAYS: number;
  /** all = every listing is reviewed before publishing; flagged = only listings with risk flags. */
  LISTING_REVIEW: 'all' | 'flagged';
  ENABLE_SWAGGER: boolean;
  SMTP_URL: string;
  MAIL_FROM: string;
  FEATURE_PAYMENTS: boolean;
  PAYMENT_WEBHOOK_SECRET: string;
  /** true only when the operator explicitly launches publicly; requires complete legal operator data. */
  PUBLIC_LAUNCH: boolean;
  OPERATOR_NAME: string;
  OPERATOR_ADDRESS: string;
  OPERATOR_EMAIL: string;
  OPERATOR_PHONE: string;
  OPERATOR_REPRESENTATIVE: string;
  OPERATOR_REGISTER: string;
  OPERATOR_VAT_ID: string;
}

const DEFAULT_APP_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost'];
const DEV_KEY = 'dev-only-key-change-me-dev-only-key-change-me';

export function validateEnv(raw: Record<string, unknown>): AppEnv {
  const errors: string[] = [];
  const str = (key: string, fallback?: string): string => {
    const value = raw[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (fallback !== undefined) return fallback;
    errors.push(`${key} is required`);
    return '';
  };
  const num = (key: string, fallback: number, { int = true, min = 1 } = {}) => {
    const v = Number(str(key, String(fallback)));
    if (!Number.isFinite(v) || v < min || (int && !Number.isInteger(v))) errors.push(`${key} must be a number >= ${min}`);
    return v;
  };
  const bool = (key: string, fallback: boolean) => str(key, String(fallback)) === 'true';

  const nodeEnv = str('NODE_ENV', 'development') as AppEnv['NODE_ENV'];
  if (!['development', 'production', 'test'].includes(nodeEnv)) errors.push('NODE_ENV must be development, production or test');
  const appEnv = str('APP_ENV', nodeEnv) as AppEnvName;
  if (!['development', 'test', 'staging', 'production'].includes(appEnv)) errors.push('APP_ENV must be development, test, staging or production');
  const deployed = appEnv === 'production' || appEnv === 'staging';
  if (deployed && nodeEnv !== 'production') errors.push('APP_ENV staging/production requires NODE_ENV=production');

  const secret = (key: string) => {
    const v = str(key, deployed ? undefined : DEV_KEY);
    if (deployed && v.length < 32) errors.push(`${key} must be at least 32 characters`);
    if (deployed && v === DEV_KEY) errors.push(`${key} must not use the development default`);
    return v;
  };

  const port = num('PORT', 3001);
  const webUrl = str('WEB_URL', 'http://localhost:3000').replace(/\/$/, '');
  const origins = str('CORS_ORIGINS', webUrl)
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const smtpUrl = str('SMTP_URL', deployed ? undefined : 'smtp://127.0.0.1:1025');
  if (appEnv === 'production' && /127\.0\.0\.1|localhost|mailpit/.test(smtpUrl)) {
    errors.push('SMTP_URL must point to a real mail server in production');
  }

  const review = str('LISTING_REVIEW', 'flagged') as AppEnv['LISTING_REVIEW'];
  if (!['all', 'flagged'].includes(review)) errors.push('LISTING_REVIEW must be all or flagged');

  const env: AppEnv = {
    NODE_ENV: nodeEnv,
    APP_ENV: appEnv,
    PORT: port,
    DATABASE_URL: str('DATABASE_URL'),
    JWT_SECRET: secret('JWT_SECRET'),
    ACCESS_TOKEN_TTL_SECONDS: num('ACCESS_TOKEN_TTL_SECONDS', 900, { min: 60 }),
    REFRESH_TOKEN_TTL_DAYS: num('REFRESH_TOKEN_TTL_DAYS', 30),
    MFA_ENCRYPTION_KEY: secret('MFA_ENCRYPTION_KEY'),
    MEDIA_SIGNING_KEY: secret('MEDIA_SIGNING_KEY'),
    INTERNAL_API_KEY: secret('INTERNAL_API_KEY'),
    CORS_ORIGINS: Array.from(new Set([...origins, ...DEFAULT_APP_ORIGINS])),
    WEB_URL: webUrl,
    API_PUBLIC_URL: str('API_PUBLIC_URL', `${webUrl}/api`).replace(/\/$/, ''),
    PUBLIC_URL: str('PUBLIC_URL', `http://localhost:${port}`).replace(/\/$/, ''),
    COOKIE_SECURE: bool('COOKIE_SECURE', deployed),
    UPLOAD_DIR: str('UPLOAD_DIR', 'uploads'),
    MAX_FILE_SIZE: num('MAX_FILE_SIZE', 8 * 1024 * 1024),
    MAX_IMAGES_PER_PROPERTY: num('MAX_IMAGES_PER_PROPERTY', 15),
    STORAGE_QUOTA_MB: num('STORAGE_QUOTA_MB', 300),
    RATE_LIMIT_PER_MINUTE: num('RATE_LIMIT_PER_MINUTE', 300),
    MAX_NEW_LISTINGS_PER_DAY: num('MAX_NEW_LISTINGS_PER_DAY', 10),
    LISTING_TTL_DAYS: num('LISTING_TTL_DAYS', 60),
    LISTING_REVIEW: review,
    ENABLE_SWAGGER: bool('ENABLE_SWAGGER', !deployed),
    SMTP_URL: smtpUrl,
    MAIL_FROM: str('MAIL_FROM', 'Makaan24 <no-reply@localhost>'),
    FEATURE_PAYMENTS: bool('FEATURE_PAYMENTS', false),
    PAYMENT_WEBHOOK_SECRET: str('PAYMENT_WEBHOOK_SECRET', deployed ? '' : DEV_KEY),
    PUBLIC_LAUNCH: bool('PUBLIC_LAUNCH', false),
    OPERATOR_NAME: str('OPERATOR_NAME', ''),
    OPERATOR_ADDRESS: str('OPERATOR_ADDRESS', ''),
    OPERATOR_EMAIL: str('OPERATOR_EMAIL', ''),
    OPERATOR_PHONE: str('OPERATOR_PHONE', ''),
    OPERATOR_REPRESENTATIVE: str('OPERATOR_REPRESENTATIVE', ''),
    OPERATOR_REGISTER: str('OPERATOR_REGISTER', ''),
    OPERATOR_VAT_ID: str('OPERATOR_VAT_ID', ''),
  };

  if (env.FEATURE_PAYMENTS && deployed) errors.push('FEATURE_PAYMENTS is sandbox-only and must stay false on staging/production');
  if (env.PUBLIC_LAUNCH) {
    const missing = ['OPERATOR_NAME', 'OPERATOR_ADDRESS', 'OPERATOR_EMAIL'].filter((k) => !env[k as keyof AppEnv]);
    if (missing.length) errors.push(`PUBLIC_LAUNCH=true requires legal operator data: ${missing.join(', ')}`);
    if (appEnv !== 'production') errors.push('PUBLIC_LAUNCH=true is only allowed with APP_ENV=production');
  }

  if (errors.length) throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  return env;
}
