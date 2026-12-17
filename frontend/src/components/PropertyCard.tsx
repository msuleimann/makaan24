'use client';

import Link from 'next/link';
import { FiMapPin } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { formatNumber, formatPrice } from '@/lib/format';
import { listingHref } from '@/lib/platform';
import type { Property } from '@/lib/types';
import { AreaIcon, BathIcon, BedIcon } from './Icons';

export default function PropertyCard({ property }: { property: Property }) {
  const { dict, fmt } = useI18n();
  const locale = dict.meta.locale;
  const cover = property.images[0]?.url;
  const place = [property.district, property.postalCode ? `${property.postalCode} ${property.city}` : property.city].filter(Boolean).join(', ');
  const shownPrice = property.purpose === 'RENT' && property.totalRent ? property.totalRent : property.price;

  return (
    <Link href={listingHref(property.id)} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div className="grid h-full place-items-center text-slate-400" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5" /></svg>
          </div>
        )}
        <span className={`absolute start-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold text-white shadow ${property.purpose === 'RENT' ? 'bg-emerald-700' : 'bg-brand-700'}`}>
          {dict.purposes[property.purpose]}
        </span>
        {property.featured && (
          <span className="absolute end-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950" title={dict.listing2.featuredHint}>
            {dict.listing2.featured}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-lg font-bold text-slate-900 dark:text-white">
          {formatPrice(shownPrice, property.currency, locale)}
          {property.purpose === 'RENT' && <span className="ms-1 text-sm font-medium text-slate-600 dark:text-slate-400">{property.totalRent ? `${dict.listing2.totalRent} ` : ''}{dict.property.perMonth}</span>}
        </p>
        <h3 className="line-clamp-2 font-semibold leading-snug text-slate-800 dark:text-slate-100" dir="auto">{property.title}</h3>
        <p className="flex items-center gap-1 text-sm text-slate-600 dark:text-slate-400">
          <FiMapPin className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate" dir="auto">{place}</span>
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-2">
          <span className="chip">{dict.types[property.type]}</span>
          {property.rooms ? <span className="chip">{fmt('{n} {u}', { n: formatNumber(property.rooms, locale), u: dict.listing2.rooms })}</span> : property.bedrooms > 0 && (
            <span className="chip"><BedIcon /> <span className="sr-only">{dict.property.bedrooms}</span>{property.bedrooms}</span>
          )}
          {property.bathrooms > 0 && <span className="chip"><BathIcon /> <span className="sr-only">{dict.property.bathrooms}</span>{property.bathrooms}</span>}
          <span className="chip"><AreaIcon /> {fmt('{n} {u}', { n: formatNumber(property.area, locale), u: dict.property.areaUnit })}</span>
        </div>
      </div>
    </Link>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-slate-200 dark:bg-slate-800" />
      <div className="space-y-3 p-4">
        <div className="h-5 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}
