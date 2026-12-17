import type { MetadataRoute } from 'next';
import { INDEXABLE, SERVER_API, SITE_URL } from '@/lib/server/listing';

export const dynamic = 'force-static';
export const revalidate = 3600;

const STATIC = ['', '/search/', '/impressum/', '/datenschutz/', '/agb/', '/inseratsregeln/', '/barrierefreiheit/', '/melden/', '/kontakt/', '/about/'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = STATIC.map((p) => ({ url: `${SITE_URL}${p || '/'}` }));
  if (!INDEXABLE) return pages;
  try {
    const res = await fetch(`${SERVER_API}/properties/sitemap`, { next: { revalidate: 3600 } });
    if (res.ok) {
      const items = (await res.json()) as { id: string; updatedAt: string }[];
      pages.push(...items.map((i) => ({ url: `${SITE_URL}/l/${i.id}/`, lastModified: i.updatedAt })));
    }
  } catch {
    /* API unreachable: serve static entries only */
  }
  return pages;
}
