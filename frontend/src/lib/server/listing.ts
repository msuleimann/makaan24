import { headers } from 'next/headers';
import { isIP } from 'node:net';
import type { Property } from '@/lib/types';

/** API base used by the Node server (internal network URL preferred over the public one). */
export const SERVER_API = (process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const INDEXABLE = process.env.SEO_INDEXING === 'true';

/**
 * Headers for server-side API requests made on behalf of a visitor: with the shared INTERNAL_API_KEY the
 * API rate-limits per visitor instead of counting every page of every visitor against this server.
 * The visitor IP comes from the reverse proxy (Caddy sets X-Forwarded-For); without key or IP nothing is added.
 */
export async function visitorHeaders(): Promise<Record<string, string>> {
  const key = process.env.INTERNAL_API_KEY;
  if (!key) return {};
  const h = await headers();
  const ip = (h.get('x-forwarded-for')?.split(',')[0] ?? h.get('x-real-ip') ?? '').trim();
  return isIP(ip) ? { 'x-m24-internal-key': key, 'x-m24-client-ip': ip } : {};
}

/** Loads a published listing for server rendering; returns null for 404 (unknown or not public). */
export async function fetchListing(id: string): Promise<Property | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const res = await fetch(`${SERVER_API}/properties/${id}`, { next: { revalidate: 300 }, headers: { Accept: 'application/json', ...(await visitorHeaders()) } });
  if ([400, 403, 404].includes(res.status)) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return (await res.json()) as Property;
}
