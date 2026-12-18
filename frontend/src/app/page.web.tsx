import { cookies } from 'next/headers';
import HomePage, { type City, type HomeInitial } from '@/components/HomeView';
import { isMarket } from '@/lib/markets';
import { toQuery } from '@/lib/query';
import { SERVER_API, visitorHeaders } from '@/lib/server/listing';
import type { Paginated, Property } from '@/lib/types';

/**
 * Web build: latest listings and cities come with the HTML (market from the cookie the browser sets),
 * so the first photos appear without waiting for the JavaScript. On API trouble the page loads them in
 * the browser as before.
 */
export default async function Home() {
  const m = (await cookies()).get('m24_market')?.value;
  const country = isMarket(m) ? m : undefined;
  const headers = { Accept: 'application/json', ...(await visitorHeaders()) };
  const get = async <T,>(path: string): Promise<T | null> => {
    try {
      const res = await fetch(`${SERVER_API}${path}`, { cache: 'no-store', headers, signal: AbortSignal.timeout(2500) });
      return res.ok ? ((await res.json()) as T) : null;
    } catch {
      return null;
    }
  };
  const [latest, stats] = await Promise.all([
    get<Paginated<Property>>(`/properties${toQuery({ limit: 6, sort: 'newest', countryCode: country })}`),
    get<{ cities: City[] }>('/properties/stats'),
  ]);
  const initial: HomeInitial = latest && stats ? { country, latest: latest.data, cities: stats.cities } : null;
  return (
    <>
      {initial && <span id="m24-ssr-home" hidden />}
      <HomePage initial={initial} />
    </>
  );
}
