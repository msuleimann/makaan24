import type { Paginated, Property, PropertyImage, PropertyInput, SearchParams, User } from './types';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');
const TOKEN_KEY = 'makaan24.token';

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: string[]) {
    super(message);
  }
}

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();
export const onUnauthorized = (fn: Listener) => {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
};

async function request<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = tokenStore.get();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'network');
  }

  if (res.status === 401 && token && init.auth !== false) {
    tokenStore.set(null);
    unauthorizedListeners.forEach((fn) => fn());
  }
  if (!res.ok) {
    let message = res.statusText;
    let details: string[] | undefined;
    try {
      const body = await res.json();
      if (Array.isArray(body.message)) {
        details = body.message;
        message = body.message.join(', ');
      } else if (body.message) {
        message = body.message;
      }
    } catch {
      /* not json */
    }
    throw new ApiError(res.status, message, details);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

function toQuery(params: object) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const api = {
  login: (email: string, password: string) =>
    request<{ user: User; token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }), auth: false }),
  register: (data: { name: string; email: string; password: string; phone?: string }) =>
    request<{ user: User; token: string }>('/auth/register', { method: 'POST', body: JSON.stringify(data), auth: false }),
  profile: () => request<User>('/auth/profile'),
  updateProfile: (data: { name?: string; phone?: string }) =>
    request<User>('/auth/profile', { method: 'PATCH', body: JSON.stringify(data) }),

  listProperties: (params: SearchParams = {}) => request<Paginated<Property>>(`/properties${toQuery(params)}`),
  getProperty: (id: string) => request<Property>(`/properties/${encodeURIComponent(id)}`),
  myProperties: () => request<Property[]>('/properties/mine'),
  stats: () => request<{ available: number; cities: { city: string; count: number }[] }>('/properties/stats'),
  features: () => request<{ id: string; name: string }[]>('/properties/features'),
  createProperty: (data: PropertyInput) => request<Property>('/properties', { method: 'POST', body: JSON.stringify(data) }),
  updateProperty: (id: string, data: Partial<PropertyInput>) =>
    request<Property>(`/properties/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteProperty: (id: string) => request<{ success: boolean }>(`/properties/${id}`, { method: 'DELETE' }),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('images', f));
    return request<PropertyImage[]>(`/properties/${id}/images`, { method: 'POST', body: form });
  },
  deleteImage: (id: string, imageId: string) =>
    request<PropertyImage[]>(`/properties/${id}/images/${imageId}`, { method: 'DELETE' }),
  reorderImages: (id: string, imageIds: string[]) =>
    request<PropertyImage[]>(`/properties/${id}/images/order`, { method: 'PATCH', body: JSON.stringify({ imageIds }) }),
};
