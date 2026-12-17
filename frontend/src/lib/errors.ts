import type { Dictionary } from '@/i18n/en';
import { ApiError } from './api';

export function errorMessage(err: unknown, dict: Dictionary): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return dict.errors.network;
    if (err.status === 429) return dict.errors.tooManyRequests;
    if (err.status === 401 && err.message.toLowerCase().includes('invalid')) return dict.auth.invalidCredentials;
    if (err.status === 409) return dict.auth.emailTaken;
    if (err.status === 404) return dict.property.notFound;
  }
  return dict.errors.generic;
}
