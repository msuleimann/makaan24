import type { Dictionary } from '@/i18n';
import { ApiError } from './api';

export function errorMessage(err: unknown, dict: Dictionary): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return dict.errors.network;
    if (err.status === 429) return dict.errors.tooManyRequests;
    if (err.code === 'EMAIL_NOT_VERIFIED') return dict.auth2.notVerifiedBanner;
    if (err.code === 'MFA_REQUIRED') return dict.security.mfaRequiredStaff;
    if (err.code === 'ACCOUNT_BLOCKED') return dict.auth2.blocked;
    if (err.code === 'CURRENCY_REQUIRED') return dict.search2.currencyRequired;
    if (err.code === 'QUOTA_EXCEEDED') return dict.listing2.quotaExceeded;
    if (err.code === 'BLOCKED') return dict.messages.blocked;
    if (err.code === 'WEAK_PASSWORD') return dict.auth2.weakPassword;
    if (err.code === 'PARTICIPANT_DELETED') return dict.messages.otherDeleted;
    if (err.status === 401 && /invalid email or password/i.test(err.message)) return dict.auth.invalidCredentials;
    if (err.status === 401 && /invalid code/i.test(err.message)) return dict.auth2.invalidCode;
    if (err.status === 400 && /invalid or expired link/i.test(err.message)) return dict.auth2.linkInvalid;
    if (err.status === 400 && /password is incorrect/i.test(err.message)) return dict.security.wrongPassword;
    if (err.status === 404) return dict.property.notFound;
  }
  return dict.errors.generic;
}
