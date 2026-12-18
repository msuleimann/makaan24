import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import SearchPage, { type InitialResults } from '@/components/SearchView';
import { isMarket } from '@/lib/markets';
import { toQuery } from '@/lib/query';
import { fromParams, toApi, toQueryString, validate } from '@/lib/search-state';
import { SERVER_API, visitorHeaders } from '@/lib/server/listing';
import type { Paginated, Property } from '@/lib/types';

/**
 * Web build: the first results page is loaded on the server and sent with the HTML, so the listings and
 * the first photo appear without waiting for the JavaScript (important on slow connections).
 * The saved market (cookie) is applied here as a redirect, so the page never shows "all" first.
 * If the API is slow or fails, the page falls back to loading in the browser exactly as before.
 */
export default async function Search({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) params.append(k, x);
  const filters = fromParams(params);
  const view = params.get('view') === 'map' ? 'view=map' : '';

  const market = (await cookies()).get('m24_market')?.value;
  if (!filters.country && !filters.place && isMarket(market) && !params.has('country')) {
    redirect(`/search/?${[toQueryString({ ...filters, country: market }), view].filter(Boolean).join('&')}`);
  }

  let initial: InitialResults = null;
  if (!Object.keys(validate(filters)).length) {
    try {
      const res = await fetch(`${SERVER_API}/properties${toQuery(toApi(filters))}`, {
        cache: 'no-store',
        headers: { Accept: 'application/json', ...(await visitorHeaders()) },
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) initial = { key: toQueryString(filters), result: (await res.json()) as Paginated<Property> };
    } catch {
      /* fall back to loading in the browser */
    }
  }
  return (
    <>
      {initial && <span id="m24-ssr-results" hidden />}
      <SearchPage initial={initial} />
    </>
  );
}
