import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * `prisma generate` must work in a clean build context without secrets (e.g. Docker builds),
 * so DATABASE_URL is optional here. Commands that really need a database (migrate, seed)
 * fail with a clear error from Prisma when it is missing, and the API validates it strictly at startup.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node dist/seed.js',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
