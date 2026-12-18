import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' };
  const strong = { JWT_SECRET: 'a'.repeat(40), MFA_ENCRYPTION_KEY: 'b'.repeat(40), MEDIA_SIGNING_KEY: 'c'.repeat(40), INTERNAL_API_KEY: 'e'.repeat(40), SMTP_URL: 'smtps://user:pw@mail.example.com:465', PAYMENT_WEBHOOK_SECRET: 'd'.repeat(40) };

  it('applies safe defaults in development', () => {
    const env = validateEnv({ ...base });
    expect(env.APP_ENV).toBe('development');
    expect(env.ENABLE_SWAGGER).toBe(true);
    expect(env.CORS_ORIGINS).toEqual(expect.arrayContaining(['http://localhost:3000', 'capacitor://localhost', 'https://localhost']));
    expect(env.FEATURE_PAYMENTS).toBe(false);
  });

  it('requires strong, non-default secrets on staging and production', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production', APP_ENV: 'production' })).toThrow(/JWT_SECRET/);
    expect(() => validateEnv({ ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'production', JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(() => validateEnv({ ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'production' })).not.toThrow();
  });

  it('keeps environments strictly separated', () => {
    expect(() => validateEnv({ ...base, ...strong, NODE_ENV: 'development', APP_ENV: 'production' })).toThrow(/NODE_ENV=production/);
    expect(() => validateEnv({ ...base, APP_ENV: 'qa' })).toThrow(/APP_ENV/);
  });

  it('refuses the local mail catcher and sandbox payments in production', () => {
    expect(() => validateEnv({ ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'production', SMTP_URL: 'smtp://mailpit:1025' })).toThrow(/SMTP_URL/);
    expect(() => validateEnv({ ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'staging', FEATURE_PAYMENTS: 'true' })).toThrow(/FEATURE_PAYMENTS/);
  });

  it('blocks a public launch without legal operator data', () => {
    const prod = { ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'production', PUBLIC_LAUNCH: 'true' };
    expect(() => validateEnv(prod)).toThrow(/OPERATOR_NAME/);
    expect(() => validateEnv({ ...prod, OPERATOR_NAME: 'Max Muster', OPERATOR_ADDRESS: 'Str. 1, 66111 Saarbrücken', OPERATOR_EMAIL: 'info@example.de' })).not.toThrow();
    expect(() => validateEnv({ ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'staging', PUBLIC_LAUNCH: 'true', OPERATOR_NAME: 'x', OPERATOR_ADDRESS: 'y', OPERATOR_EMAIL: 'z@z.de' })).toThrow(/PUBLIC_LAUNCH/);
  });

  it('disables swagger by default on deployed environments', () => {
    expect(validateEnv({ ...base, ...strong, NODE_ENV: 'production', APP_ENV: 'staging' }).ENABLE_SWAGGER).toBe(false);
  });
});
