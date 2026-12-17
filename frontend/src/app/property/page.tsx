'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { FiCheck, FiEdit2, FiMail, FiMapPin, FiPhone, FiShare2 } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import Gallery from '@/components/Gallery';
import { AreaIcon, BathIcon, BedIcon } from '@/components/Icons';
import { ErrorState, PageLoader } from '@/components/States';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatNumber, formatPrice, phoneDigits } from '@/lib/format';
import type { Property } from '@/lib/types';

function PropertyView() {
  const { dict, fmt } = useI18n();
  const { user } = useAuth();
  const id = useSearchParams().get('id') || '';
  const [property, setProperty] = useState<Property | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [copied, setCopied] = useState(false);
  const locale = dict.meta.locale;

  const load = useCallback(() => {
    setError(null);
    setProperty(null);
    if (!id) {
      setError(new Error('missing id'));
      return;
    }
    api.getProperty(id).then(setProperty).catch(setError);
  }, [id]);

  useEffect(load, [load, user?.id]);

  useEffect(() => {
    if (property) document.title = `${property.title} · Makaan24`;
  }, [property]);

  if (error) {
    return (
      <div className="container-page py-10">
        <ErrorState message={id ? errorMessage(error, dict) : dict.property.notFound} onRetry={id ? load : undefined} />
      </div>
    );
  }
  if (!property) return <PageLoader />;

  const isOwner = user && (user.id === property.userId || user.role === 'ADMIN');
  const phone = property.user?.phone ? phoneDigits(property.user.phone) : null;
  const waText = encodeURIComponent(fmt(dict.property.whatsappMessage, { title: property.title }));

  const share = async () => {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const url = `${siteUrl.replace(/\/$/, '')}/property/?id=${property.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: property.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* user cancelled */
    }
  };

  const facts = [
    { label: dict.property.type, value: dict.types[property.type] },
    { label: dict.property.purpose, value: dict.purposes[property.purpose] },
    { label: dict.property.area, value: `${formatNumber(property.area, locale)} ${dict.property.areaUnit}`, icon: <AreaIcon /> },
    { label: dict.property.bedrooms, value: String(property.bedrooms), icon: <BedIcon /> },
    { label: dict.property.bathrooms, value: String(property.bathrooms), icon: <BathIcon /> },
    { label: dict.property.status, value: dict.statuses[property.status] },
  ];

  return (
    <div className="container-page py-6 sm:py-10">
      {isOwner && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-900 dark:bg-brand-950/50 dark:text-brand-200">
          <span>{dict.property.yourListing}</span>
          <Link href={`/listings/edit/?id=${property.id}`} className="btn-primary !min-h-[36px] !py-1.5">
            <FiEdit2 className="h-4 w-4" /> {dict.common.edit}
          </Link>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <Gallery images={property.images} title={property.title} />

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold text-white ${property.purpose === 'RENT' ? 'bg-emerald-600' : 'bg-brand-600'}`}>
                {dict.purposes[property.purpose]}
              </span>
              <span className="chip">{dict.types[property.type]}</span>
              {property.status !== 'AVAILABLE' && <span className="chip">{dict.statuses[property.status]}</span>}
            </div>
            <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl">{property.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <FiMapPin className="h-4 w-4 shrink-0" aria-hidden />
              {[property.address, property.city, property.country].filter(Boolean).join('، ')}
            </p>
            <p className="mt-4 text-3xl font-bold text-brand-700 dark:text-brand-400">
              {formatPrice(property.price, property.currency, locale)}
              {property.purpose === 'RENT' && <span className="ms-1 text-base font-medium text-slate-500">{dict.property.perMonth}</span>}
            </p>
          </div>

          <section className="card mt-6 p-5">
            <h2 className="mb-4 text-lg font-bold">{dict.property.details}</h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {facts.map((f) => (
                <div key={f.label}>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{f.label}</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-semibold">{f.icon}{f.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="card mt-6 p-5">
            <h2 className="mb-3 text-lg font-bold">{dict.property.description}</h2>
            <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300" dir="auto">{property.description}</p>
          </section>

          {property.features.length > 0 && (
            <section className="card mt-6 p-5">
              <h2 className="mb-3 text-lg font-bold">{dict.property.features}</h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {property.features.map(({ feature }) => (
                  <li key={feature.id} className="flex items-center gap-2 text-sm">
                    <FiCheck className="h-4 w-4 text-emerald-600" aria-hidden />
                    {dict.features[feature.name] ?? feature.name}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside>
          <div className="card sticky top-24 p-5">
            <h2 className="text-lg font-bold">{dict.property.contact}</h2>
            {property.user && (
              <div className="mt-4 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-100 font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-200">
                  {property.user.name.trim().charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="font-semibold">{property.user.name}</p>
                  <p className="text-xs text-slate-500">{fmt(dict.property.postedOn, { date: formatDate(property.createdAt, locale) })}</p>
                </div>
              </div>
            )}
            <div className="mt-5 grid gap-2">
              {phone && (
                <>
                  <a href={`tel:${phone}`} className="btn-primary">
                    <FiPhone className="h-4 w-4" /> {dict.property.call}
                  </a>
                  <a
                    href={`https://wa.me/${phone.replace('+', '')}?text=${waText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn bg-[#25D366] text-white hover:bg-[#1ebe5b]"
                  >
                    <FaWhatsapp className="h-4 w-4" /> {dict.property.whatsapp}
                  </a>
                </>
              )}
              {property.user?.email && (
                <a href={`mailto:${property.user.email}?subject=${encodeURIComponent(property.title)}`} className="btn-secondary">
                  <FiMail className="h-4 w-4" /> {dict.property.email}
                </a>
              )}
              <button type="button" onClick={share} className="btn-ghost">
                <FiShare2 className="h-4 w-4" /> {copied ? dict.property.linkCopied : dict.property.share}
              </button>
            </div>
            <p className="hint mt-4 text-center">{dict.property.contactHint}</p>
          </div>
        </aside>
      </div>

      {phone && (
        <div
          className="fixed inset-x-0 z-30 flex gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950 lg:hidden"
          style={{ bottom: 'calc(56px + env(safe-area-inset-bottom))' }}
        >
          <a href={`tel:${phone}`} className="btn-primary flex-1"><FiPhone className="h-4 w-4" /> {dict.property.call}</a>
          <a href={`https://wa.me/${phone.replace('+', '')}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="btn flex-1 bg-[#25D366] text-white">
            <FaWhatsapp className="h-4 w-4" /> {dict.property.whatsapp}
          </a>
        </div>
      )}
    </div>
  );
}

export default function PropertyPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <PropertyView />
    </Suspense>
  );
}
