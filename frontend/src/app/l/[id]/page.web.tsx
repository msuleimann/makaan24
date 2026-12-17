import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PropertyView from '@/components/PropertyView';
import { fetchListing, INDEXABLE, SITE_URL } from '@/lib/server/listing';

export const revalidate = 300;

type Params = { params: Promise<{ id: string }> };

function absolute(url: string) {
  return url.startsWith('http') ? url : `${SITE_URL}${url}`;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await fetchListing((await params).id);
  if (!p) return { title: 'Not found', robots: { index: false } };
  const description = p.description.replace(/\s+/g, ' ').slice(0, 160);
  const url = `${SITE_URL}/l/${p.id}/`;
  return {
    title: p.title,
    description,
    alternates: { canonical: url },
    robots: { index: INDEXABLE, follow: INDEXABLE },
    openGraph: { type: 'website', url, title: p.title, description, images: p.images.slice(0, 1).map((i) => absolute(i.url)) },
  };
}

/** Server-rendered public listing page (web build only). Unknown or non-public ids return HTTP 404. */
export default async function ListingPage({ params }: Params) {
  const p = await fetchListing((await params).id);
  if (!p) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: p.title,
    url: `${SITE_URL}/l/${p.id}/`,
    price: p.price,
    priceCurrency: p.currency,
    businessFunction: p.purpose === 'RENT' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell',
    image: p.images.slice(0, 3).map((i) => absolute(i.url)),
    itemOffered: {
      '@type': 'Accommodation',
      floorSize: { '@type': 'QuantitativeValue', value: p.area, unitCode: 'MTK' },
      numberOfRooms: p.rooms ?? undefined,
      address: { '@type': 'PostalAddress', addressLocality: p.city, postalCode: p.postalCode ?? undefined, addressCountry: p.countryCode },
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <PropertyView initial={p} />
    </>
  );
}
