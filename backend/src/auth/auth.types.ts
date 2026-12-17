import { UserRole } from '../generated/prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: UserRole;
}

export const PUBLIC_USER_SELECT = { id: true, email: true, name: true, phone: true, role: true, createdAt: true } as const;
