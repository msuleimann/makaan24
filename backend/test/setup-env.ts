/**
 * Test isolation guard: end-to-end tests only ever run against a dedicated test database.
 * They refuse to start if TEST_DATABASE_URL is missing or does not point to a database whose name ends in "_test".
 */
import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is not set. Tests never use DATABASE_URL.');
const dbName = new URL(url).pathname.replace(/^\//, '');
if (!/_test$/.test(dbName)) throw new Error(`Refusing to run tests against database "${dbName}" (name must end with _test)`);
if (process.env.APP_ENV === 'production' || process.env.NODE_ENV === 'production') throw new Error('Refusing to run tests in production mode');

Object.assign(process.env, {
  APP_ENV: 'test',
  NODE_ENV: 'test',
  DATABASE_URL: url,
  UPLOAD_DIR: mkdtempSync(join(tmpdir(), 'm24-uploads-')),
  WEB_URL: 'http://localhost:3000',
  PUBLIC_URL: 'http://localhost:3001',
  MAX_IMAGES_PER_PROPERTY: '4',
  STORAGE_QUOTA_MB: '3',
  MAX_NEW_LISTINGS_PER_DAY: '50',
  FEATURE_PAYMENTS: 'true',
  LISTING_REVIEW: 'flagged',
});
