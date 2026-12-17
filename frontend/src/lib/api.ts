import { isNativeApp } from './platform';
import { secureStore } from './secure-store';
import type { AdvertiserStats, Conversation, MapPoint, ConversationSummary, ListingAction, Names, Paginated, PlaceSuggestion, Property, PropertyImage, PropertyInput, PublicConfig, SearchParams, User } from './types';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: string[], public body?: Record<string, unknown>) {
    super(message);
  }
}

/** The access token lives only in memory (never in localStorage) to limit the impact of XSS. */
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<(u: User | null) => void>();
export const onSession = (fn: (u: User | null) => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const emit = (u: User | null) => listeners.forEach((fn) => fn(u));

type AuthResult = { user: User; accessToken: string; refreshToken?: string };

async function storeSession(res: AuthResult) {
  accessToken = res.accessToken;
  if (res.refreshToken) await secureStore.set(res.refreshToken);
  emit(res.user);
  return res.user;
}

export async function clearSession() {
  accessToken = null;
  await secureStore.set(null);
  emit(null);
}

function baseHeaders(extra?: HeadersInit) {
  const h = new Headers(extra);
  // Custom header: required by the API for cookie-based endpoints (CSRF protection).
  h.set('X-Requested-With', 'makaan24');
  if (isNativeApp()) h.set('X-Client', 'app');
  return h;
}

/** Uses the HttpOnly cookie (web) or the securely stored token (app) to obtain a fresh access token. */
export async function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const body = isNativeApp() ? JSON.stringify({ refreshToken: (await secureStore.get()) ?? '' }) : '{}';
      const res = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include', headers: baseHeaders({ 'Content-Type': 'application/json' }), body });
      if (!res.ok) {
        await clearSession();
        return false;
      }
      await storeSession(await res.json());
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

async function request<T>(path: string, init: RequestInit & { retry?: boolean } = {}): Promise<T> {
  const headers = baseHeaders(init.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' });
  } catch {
    throw new ApiError(0, 'network', 'NETWORK');
  }
  if (res.status === 401 && accessToken && init.retry !== false && (await refreshSession())) {
    return request<T>(path, { ...init, retry: false });
  }
  if (!res.ok) {
    let body: Record<string, unknown> = {};
    try {
      body = await res.json();
    } catch {
      /* not json */
    }
    const msg = Array.isArray(body.message) ? (body.message as string[]).join(', ') : String(body.message ?? res.statusText);
    throw new ApiError(res.status, msg, body.code as string | undefined, (Array.isArray(body.message) ? body.message : body.missing) as string[] | undefined, body);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

function toQuery(params: object) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : '';
}

export type LoginResult = { user: User } | { mfaRequired: true; mfaToken: string };

export const api = {
  // ───── auth ─────
  async login(email: string, password: string): Promise<LoginResult> {
    const res = await request<AuthResult | { mfaRequired: true; mfaToken: string }>('/auth/login', json('POST', { email, password }));
    if ('mfaRequired' in res) return res;
    return { user: await storeSession(res) };
  },
  async loginMfa(mfaToken: string, code: string) {
    return storeSession(await request<AuthResult>('/auth/login/mfa', json('POST', { mfaToken, code })));
  },
  register: (data: { name: string; email: string; password: string; locale: string; acceptTerms: boolean }) => request<{ message: string }>('/auth/register', json('POST', data)),
  verifyEmail: (token: string) => request<{ verified: boolean }>('/auth/verify-email', json('POST', { token })),
  resendVerification: (email: string) => request('/auth/resend-verification', json('POST', { email })),
  forgotPassword: (email: string) => request('/auth/forgot-password', json('POST', { email })),
  resetPassword: (token: string, password: string) => request('/auth/reset-password', json('POST', { token, password })),
  setupAccount: (token: string, password: string) => request('/auth/setup-account', json('POST', { token, password })),
  confirmEmailChange: (token: string) => request('/auth/confirm-email-change', json('POST', { token })),
  async logout() {
    const body = isNativeApp() ? { refreshToken: (await secureStore.get()) ?? '' } : {};
    await request('/auth/logout', json('POST', body)).catch(() => {});
    await clearSession();
  },

  // ───── account ─────
  account: () => request<User>('/account'),
  updateAccount: (data: { name?: string; phone?: string; publicPhone?: string; locale?: string }) => request<User>('/account', json('PATCH', data)),
  async changePassword(currentPassword: string, password: string) {
    return storeSession(await request<AuthResult>('/account/password', json('POST', { currentPassword, password })));
  },
  changeEmail: (newEmail: string, currentPassword: string) => request('/account/email', json('POST', { newEmail, currentPassword })),
  sessions: () => request<{ id: string; userAgent: string | null; createdAt: string; lastUsedAt: string }[]>('/account/sessions'),
  revokeSession: (id: string) => request(`/account/sessions/${id}`, { method: 'DELETE' }),
  async logoutAll() {
    await request('/account/logout-all', json('POST'));
    await clearSession();
  },
  mfaSetup: (password: string) => request<{ secret: string; otpauthUrl: string }>('/account/mfa/setup', json('POST', { password })),
  mfaEnable: (code: string) => request<{ recoveryCodes: string[] }>('/account/mfa/enable', json('POST', { code })),
  mfaDisable: (password: string, code: string) => request('/account/mfa/disable', json('POST', { password, code })),
  exportData: () => request<Record<string, unknown>>('/account/export'),
  async deleteAccount(password: string, code?: string) {
    await request('/account/delete', json('POST', { password, code: code || undefined }));
    await clearSession();
  },

  // ───── listings ─────
  config: () => request<PublicConfig>('/config'),
  listProperties: (params: SearchParams = {}) => request<Paginated<Property>>(`/properties${toQuery(params)}`),
  getProperty: (id: string) => request<Property>(`/properties/${encodeURIComponent(id)}`),
  recordView: (id: string) => request(`/properties/${id}/view`, json('POST')).catch(() => {}),
  myProperties: () => request<Property[]>('/properties/mine'),
  myStats: () => request<AdvertiserStats>('/properties/mine/stats'),
  mapPoints: (params: SearchParams = {}) => {
    const { page: _p, limit: _l, sort: _s, ...rest } = params;
    return request<{ points: MapPoint[]; truncated: boolean; withoutPosition: number }>(`/properties/map${toQuery(rest)}`);
  },
  stats: () => request<{ available: number; cities: { key: string; countryCode: 'SY' | 'DE'; names?: Names; count: number }[] }>('/properties/stats'),
  places: (q: string, locale: string, country?: string) => request<PlaceSuggestion[]>(`/places${toQuery({ q, locale, country })}`),
  place: (key: string, locale: string) => request<PlaceSuggestion>(`/places/${encodeURIComponent(key)}${toQuery({ locale })}`),
  features: () => request<{ id: string; name: string }[]>('/properties/features'),
  createProperty: (data: PropertyInput) => request<Property>('/properties', json('POST', data)),
  updateProperty: (id: string, data: Partial<PropertyInput>) => request<Property>(`/properties/${id}`, json('PATCH', data)),
  transition: (id: string, action: ListingAction) => request<Property>(`/properties/${id}/status`, json('POST', { action })),
  deleteProperty: (id: string) => request(`/properties/${id}`, { method: 'DELETE' }),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('images', f));
    return request<PropertyImage[]>(`/properties/${id}/images`, { method: 'POST', body: form });
  },
  deleteImage: (id: string, imageId: string) => request<PropertyImage[]>(`/properties/${id}/images/${imageId}`, { method: 'DELETE' }),
  reorderImages: (id: string, imageIds: string[]) => request<PropertyImage[]>(`/properties/${id}/images/order`, json('PATCH', { imageIds })),

  // ───── engagement ─────
  favorites: () => request<Property[]>('/favorites'),
  favoriteIds: () => request<string[]>('/favorites/ids'),
  addFavorite: (id: string) => request(`/favorites/${id}`, json('PUT')),
  removeFavorite: (id: string) => request(`/favorites/${id}`, { method: 'DELETE' }),
  savedSearches: () => request<{ id: string; name: string; params: Record<string, string>; alertsEnabled: boolean; createdAt: string }[]>('/saved-searches'),
  stopAlerts: (id: string, sig: string) => request<{ stopped: boolean; name: string }>(`/saved-searches/${encodeURIComponent(id)}/unsubscribe?sig=${encodeURIComponent(sig)}`, json('POST')),
  saveSearch: (name: string, params: Record<string, unknown>, alertsEnabled: boolean) => request('/saved-searches', json('POST', { name, params, alertsEnabled })),
  updateSavedSearch: (id: string, data: { alertsEnabled?: boolean; name?: string }) => request(`/saved-searches/${id}`, json('PATCH', data)),
  deleteSavedSearch: (id: string) => request(`/saved-searches/${id}`, { method: 'DELETE' }),
  notifications: () => request<{ items: { id: string; type: string; data: Record<string, string> | null; readAt: string | null; createdAt: string }[]; unreadCount: number }>('/notifications'),
  readNotifications: () => request('/notifications/read', json('POST')),

  // ───── messages ─────
  startConversation: (propertyId: string, body: string) => request<Conversation>(`/properties/${propertyId}/conversations`, json('POST', { body })),
  conversations: () => request<ConversationSummary[]>('/conversations'),
  conversation: (id: string) => request<Conversation>(`/conversations/${id}`),
  sendMessage: (id: string, body: string) => request<Conversation>(`/conversations/${id}/messages`, json('POST', { body })),
  block: (id: string) => request(`/conversations/${id}/block`, json('POST')),
  unblock: (id: string) => request(`/conversations/${id}/block`, { method: 'DELETE' }),

  // ───── trust ─────
  report: (data: { targetType: 'LISTING' | 'USER' | 'MESSAGE'; targetId: string; category: string; explanation: string; reporterName?: string; reporterEmail?: string; goodFaith: boolean }) =>
    request<{ trackingCode: string }>('/reports', json('POST', data)),
  reportStatus: (code: string) => request<{ trackingCode: string; status: string; decision: string | null; decisionReason: string | null; createdAt: string; decidedAt: string | null }>(`/reports/${encodeURIComponent(code)}`),
  appeals: () => request<{ id: string; targetType: string; targetId: string; text: string; status: string; decisionReason: string | null; createdAt: string }[]>('/appeals'),
  appeal: (targetType: 'LISTING' | 'USER', targetId: string, text: string) => request('/appeals', json('POST', { targetType, targetId, text })),
  contact: (data: { topic: string; name?: string; email: string; message: string; website?: string }) => request('/contact', json('POST', data)),

  // ───── agencies ─────
  myAgencies: () => request<AgencyMembership[]>('/agencies/mine'),
  createAgency: (data: AgencyInput) => request('/agencies', json('POST', data)),
  updateAgency: (id: string, data: AgencyInput) => request(`/agencies/${id}`, json('PATCH', data)),
  requestAgencyVerification: (id: string) => request(`/agencies/${id}/verification`, json('POST')),
  addAgencyMember: (id: string, email: string) => request(`/agencies/${id}/members`, json('POST', { email })),
  removeAgencyMember: (id: string, userId: string) => request(`/agencies/${id}/members/${userId}`, { method: 'DELETE' }),

  // ───── admin ─────
  admin: {
    dashboard: () => request<Record<string, number | Record<string, number>>>('/admin/dashboard'),
    users: (q: Record<string, string | number>) => request<AdminPage<AdminUser>>(`/admin/users${toQuery(q)}`),
    setUserStatus: (id: string, data: { status: string; reason: string; until?: string }) => request(`/admin/users/${id}/status`, json('POST', data)),
    setRole: (id: string, role: string, reason: string) => request(`/admin/users/${id}/role`, json('POST', { role, reason })),
    listings: (q: Record<string, string | number>) => request<AdminPage<Property>>(`/admin/listings${toQuery(q)}`),
    moderate: (id: string, decision: 'approve' | 'reject', reason?: string) => request(`/admin/listings/${id}/moderate`, json('POST', { decision, reason })),
    reports: (q: Record<string, string | number>) => request<AdminPage<AdminReport>>(`/admin/reports${toQuery(q)}`),
    decideReport: (id: string, action: string, reason: string) => request(`/admin/reports/${id}/decide`, json('POST', { action, reason })),
    appeals: (q: Record<string, string | number>) => request<AdminAppeal[]>(`/admin/appeals${toQuery(q)}`),
    decideAppeal: (id: string, decision: string, reason: string) => request(`/admin/appeals/${id}/decide`, json('POST', { decision, reason })),
    agencies: (q: Record<string, string>) => request<Agency[]>(`/admin/agencies${toQuery(q)}`),
    decideAgency: (id: string, status: string, note?: string) => request(`/admin/agencies/${id}/decide`, json('POST', { status, note })),
    contacts: (q: Record<string, string>) => request<{ id: string; topic: string; name: string | null; email: string; message: string; createdAt: string; handledAt: string | null }[]>(`/admin/contacts${toQuery(q)}`),
    handleContact: (id: string) => request(`/admin/contacts/${id}/handled`, json('POST')),
    audit: (q: Record<string, string | number>) => request<AdminPage<{ id: string; actorId: string | null; action: string; targetType: string | null; targetId: string | null; reason: string | null; createdAt: string }>>(`/admin/audit${toQuery(q)}`),
    transparency: () => request<Record<string, unknown>>('/admin/transparency'),
  },
};

export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  suspendedUntil: string | null;
  statusReason: string | null;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  _count: { properties: number };
}
export interface AdminReport {
  id: string;
  trackingCode: string;
  targetType: string;
  targetId: string;
  category: string;
  explanation: string;
  reporterEmail: string | null;
  status: string;
  createdAt: string;
}
export interface AdminAppeal {
  id: string;
  userId: string;
  targetType: string;
  targetId: string;
  text: string;
  status: string;
  createdAt: string;
}
export interface AgencyInput {
  name: string;
  legalName: string;
  address: string;
  email: string;
  phone?: string;
  registerInfo?: string;
  vatId?: string;
  licenseInfo?: string;
}
export interface Agency extends AgencyInput {
  id: string;
  verificationStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  verificationNote: string | null;
}
export interface AgencyMembership {
  agencyId: string;
  role: 'OWNER' | 'STAFF';
  agency: Agency & { members: { userId: string; role: string; user: { id: string; name: string; email: string } }[] };
}
