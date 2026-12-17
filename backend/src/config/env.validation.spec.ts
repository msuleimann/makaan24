import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' };

  it('applies safe defaults in development', () => {
    const env = validateEnv({ ...base });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3001);
    expect(env.ENABLE_SWAGGER).toBe(true);
    expect(env.CORS_ORIGINS).toContain('http://localhost:3000');
    expect(env.CORS_ORIGINS).toContain('capacitor://localhost');
  });

  it('requires a strong JWT secret in production', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production', JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('disables swagger by default in production', () => {
    const env = validateEnv({ ...base, NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) });
    expect(env.ENABLE_SWAGGER).toBe(false);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('parses a comma separated origin list', () => {
    const env = validateEnv({ ...base, CORS_ORIGINS: 'https://a.com/, https://b.com' });
    expect(env.CORS_ORIGINS).toEqual(expect.arrayContaining(['https://a.com', 'https://b.com']));
  });
});
