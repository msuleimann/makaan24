import type { MetadataRoute } from 'next';
import { INDEXABLE, SITE_URL } from '@/lib/server/listing';

/** Only production with SEO_INDEXING=true is crawlable; staging/preview stay closed. */
export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/account/', '/admin/', '/messages/', '/my-listings/', '/listings/', '/favorites/', '/notifications/', '/property/', '/verify-email/', '/reset-password/', '/setup-account/', '/confirm-email/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
