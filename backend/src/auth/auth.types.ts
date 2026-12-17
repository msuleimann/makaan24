import { AccountStatus, UserRole } from '../generated/prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: AccountStatus;
  emailVerifiedAt: Date | null;
  mfaEnabled: boolean;
  locale: string;
}

export interface AccessPayload {
  sub: string;
  ver: number;
  typ: 'access';
}

/** Fields of the user's own profile. Password hashes and MFA secrets are never selected. */
export const SELF_SELECT = {
  id: true,
  email: true,
  emailVerifiedAt: true,
  name: true,
  phone: true,
  publicPhone: true,
  role: true,
  status: true,
  mfaEnabled: true,
  locale: true,
  createdAt: true,
} as const;

export const STAFF_ROLES: UserRole[] = [UserRole.MODERATOR, UserRole.ADMIN];
