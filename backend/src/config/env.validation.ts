/**
 * Validates environment variables at startup so the API never runs
 * in production with missing or insecure configuration.
 */
export interface AppEnv {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  CORS_ORIGINS: string[];
  UPLOAD_DIR: string;
  PUBLIC_URL: string;
  MAX_FILE_SIZE: number;
  MAX_IMAGES_PER_PROPERTY: number;
  ENABLE_SWAGGER: boolean;
}

const DEFAULT_APP_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost'];

export function validateEnv(raw: Record<string, unknown>): AppEnv {
  const errors: string[] = [];
  const str = (key: string, fallback?: string): string => {
    const value = raw[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (fallback !== undefined) return fallback;
    errors.push(`${key} is required`);
    return '';
  };

  const nodeEnv = str('NODE_ENV', 'development') as AppEnv['NODE_ENV'];
  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    errors.push('NODE_ENV must be development, production or test');
  }
  const isProd = nodeEnv === 'production';

  const jwtSecret = str('JWT_SECRET', isProd ? undefined : 'dev-only-secret-change-me-dev-only-secret');
  if (isProd && jwtSecret.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters in production');
  }

  const origins = str('CORS_ORIGINS', str('FRONTEND_URL', 'http://localhost:3000'))
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const port = Number(str('PORT', '3001'));
  const maxFileSize = Number(str('MAX_FILE_SIZE', String(8 * 1024 * 1024)));
  const maxImages = Number(str('MAX_IMAGES_PER_PROPERTY', '15'));
  if (!Number.isInteger(port) || port <= 0) errors.push('PORT must be a positive integer');
  if (!Number.isFinite(maxFileSize) || maxFileSize <= 0) errors.push('MAX_FILE_SIZE must be positive');
  if (!Number.isInteger(maxImages) || maxImages <= 0) errors.push('MAX_IMAGES_PER_PROPERTY must be positive');

  const env: AppEnv = {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: str('DATABASE_URL'),
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: str('JWT_EXPIRES_IN', '7d'),
    CORS_ORIGINS: Array.from(new Set([...origins, ...DEFAULT_APP_ORIGINS])),
    UPLOAD_DIR: str('UPLOAD_DIR', 'uploads'),
    PUBLIC_URL: str('PUBLIC_URL', `http://localhost:${port}`).replace(/\/$/, ''),
    MAX_FILE_SIZE: maxFileSize,
    MAX_IMAGES_PER_PROPERTY: maxImages,
    ENABLE_SWAGGER: str('ENABLE_SWAGGER', isProd ? 'false' : 'true') === 'true',
  };

  if (errors.length) {
    throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }
  return env;
}
