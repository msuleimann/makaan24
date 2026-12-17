'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { FiAlertTriangle, FiCheck, FiEdit2, FiFlag, FiHeart, FiMapPin, FiPhone, FiShare2 } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatNumber, formatPrice, phoneDigits } from '@/lib/format';
import type { Property } from '@/lib/types';
import Dialog from './Dialog';
import Gallery from './Gallery';
import ReportForm from './ReportForm';
import { Alert, Spinner } from './States';

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div>
      <dt className="text-xs text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-semibold" dir="auto">{value}</dd>
    </div>
  );
}

function ContactBox({ property }: { property: Property }) {
  const { dict } = useI18n();
  const { user } = useAuth();
  const [body, setBody] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);
  const phone = property.advertiser.phone ? phoneDigits(property.advertiser.phone) : null;

  const send = async () => {
    if (state === 'busy' || body.trim().length < 2) return;
    setState('busy');
    setError(null);
    try {
      await api.startConversation(property.id, body.trim());
      setState('sent');
    } catch (err) {
      setError(errorMessage(err, dict));
      setState('idle');
    }
  };

  return (
    <div className="space-y-3">
      {state === 'sent' ? (
        <Alert kind="success">{dict.listing2.messageSent} <Link href="/messages/" className="font-semibold underline">{dict.nav2.messages}</Link></Alert>
      ) : user ? (
        <>
          {error && <Alert>{error}</Alert>}
          <label className="label" htmlFor="msg">{dict.listing2.messageTitle}</label>
          <textarea id="msg" className="input min-h-[96px]" maxLength={2000} placeholder={dict.listing2.messagePlaceholder} value={body} onChange={(e) => setBody(e.target.value)} dir="auto" />
          <button type="button" className="btn-primary w-full" onClick={send} disabled={state === 'busy' || body.trim().length < 2}>
            {state === 'busy' && <Spinner className="h-4 w-4 text-white" />}
            {dict.listing2.messageSend}
          </button>
        </>
      ) : (
        <Link href={`/login/?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/')}`} className="btn-primary w-full">
          {dict.listing2.loginToMessage}
        </Link>
      )}
      {phone && (
        <div className="grid grid-cols-2 gap-2">
          <a href={`tel:${phone}`} className="btn-secondary"><FiPhone className="h-4 w-4" aria-hidden /> {dict.property.call}</a>
          <a href={`https://wa.me/${phone.replace('+', '')}`} target="_blank" rel="noopener noreferrer" className="btn bg-[#1f8f4e] text-white hover:bg-[#187a41]">
            <FaWhatsapp className="h-4 w-4" aria-hidden /> {dict.property.whatsapp}
          </a>
        </div>
      )}
    </div>
  );
}

function MapOptIn({ lat, lng }: { lat: number; lng: number }) {
  const { dict } = useI18n();
  const [show, setShow] = useState(false);
  const d = 0.01;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik`;
  return show ? (
    <iframe title={dict.listing2.approxLocation} src={src} className="h-64 w-full rounded-xl border-0" loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" />
  ) : (
    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm dark:border-slate-700">
      <p className="text-slate-600 dark:text-slate-400">{dict.listing2.mapNotice}</p>
      <button type="button" className="btn-secondary mt-3" onClick={() => setShow(true)}>{dict.listing2.loadMap}</button>
    </div>
  );
}

/** Listing detail used by the SSR web page and by the app's client page. */
export default function PropertyView({ initial }: { initial: Property }) {
  const { dict, fmt } = useI18n();
  const { user } = useAuth();
  const [property, setProperty] = useState(initial);
  const [fav, setFav] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const locale = dict.meta.locale;

  // Reload with credentials: owners and staff get the private view.
  useEffect(() => {
    if (!user) return;
    api.getProperty(initial.id).then(setProperty).catch(() => {});
    api.favoriteIds().then((ids) => setFav(ids.includes(initial.id))).catch(() => {});
  }, [user, initial.id]);

  useEffect(() => {
    if (initial.status === 'PUBLISHED') api.recordView(initial.id);
  }, [initial.id, initial.status]);

  const toggleFav = async () => {
    if (!user) return (window.location.href = `/login/?next=${encodeURIComponent(window.location.pathname)}`);
    setFav(!fav);
    try {
      await (fav ? api.removeFavorite(property.id) : api.addFavorite(property.id));
    } catch {
      setFav(fav);
    }
  };

  const share = async () => {
    const url = window.location.href.split('#')[0];
    try {
      if (navigator.share) return await navigator.share({ title: property.title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* cancelled */
    }
  };

  const isRent = property.purpose === 'RENT';
  const money = (v: number | null | undefined) => (v === null || v === undefined ? null : formatPrice(v, property.currency, locale));
  const place = [property.address, property.district, [property.postalCode, property.city].filter(Boolean).join(' '), property.country].filter(Boolean).join(', ');
  const adv = property.advertiser;

  return (
    <div className="container-page py-6 sm:py-10">
      {property.canManage && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 dark:border-brand-900 dark:bg-brand-950/50 dark:text-brand-100">
          <span>
            <strong>{dict.statuses[property.status]}</strong> · {fmt(dict.listing2.statusHelp[property.status] ?? '', { reason: property.statusReason ?? '' })}
          </span>
          <Link href={`/listings/edit/?id=${property.id}`} className="btn-primary !min-h-[36px] !py-1.5"><FiEdit2 className="h-4 w-4" aria-hidden /> {dict.listing2.editListing}</Link>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <article className="min-w-0">
          <Gallery images={property.images} title={property.title} />

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold text-white ${isRent ? 'bg-emerald-700' : 'bg-brand-700'}`}>{dict.purposes[property.purpose]}</span>
              <span className="chip">{dict.types[property.type]}</span>
              {property.featured && <span className="rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">{dict.listing2.featured}</span>}
            </div>
            <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-3xl" dir="auto">{property.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              <FiMapPin className="h-4 w-4 shrink-0" aria-hidden />
              <span dir="auto">{place}</span>
            </p>
            <p className="mt-4 text-3xl font-bold text-brand-700 dark:text-brand-300">
              {money(isRent && property.totalRent ? property.totalRent : property.price)}
              {isRent && <span className="ms-1 text-base font-medium text-slate-600 dark:text-slate-400">{property.totalRent ? `${dict.listing2.totalRent} ` : ''}{dict.property.perMonth}</span>}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={toggleFav} className="btn-secondary" aria-pressed={fav}>
                <FiHeart className={`h-4 w-4 ${fav ? 'fill-red-500 text-red-500' : ''}`} aria-hidden /> {fav ? dict.listing2.unfavorite : dict.listing2.favorite}
              </button>
              <button type="button" onClick={share} className="btn-secondary"><FiShare2 className="h-4 w-4" aria-hidden /> {copied ? dict.property.linkCopied : dict.property.share}</button>
              <button type="button" onClick={() => setReportOpen(true)} className="btn-ghost"><FiFlag className="h-4 w-4" aria-hidden /> {dict.listing2.report}</button>
            </div>
          </div>

          {isRent && (
            <section className="card mt-6 p-5" aria-labelledby="costs">
              <h2 id="costs" className="mb-4 text-lg font-bold">{dict.listing2.totalRent}</h2>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Row label={dict.listing2.baseRent} value={money(property.price)} />
                <Row label={dict.listing2.serviceCharges} value={money(property.serviceCharges)} />
                <Row label={dict.listing2.heatingCosts} value={property.heatingInServiceCharges ? dict.listing2.heatingIncluded : money(property.heatingCosts)} />
                <Row label={dict.listing2.totalRent} value={money(property.totalRent)} />
                <Row label={dict.listing2.deposit} value={money(property.deposit)} />
                <Row label={dict.listing2.rentPeriod} value={property.rentPeriod ? dict.listing2.rentPeriods[property.rentPeriod] : null} />
              </dl>
            </section>
          )}

          <section className="card mt-6 p-5" aria-labelledby="details">
            <h2 id="details" className="mb-4 text-lg font-bold">{dict.property.details}</h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Row label={dict.property.type} value={dict.types[property.type]} />
              <Row label={dict.property.area} value={`${formatNumber(property.area, locale)} ${dict.property.areaUnit}`} />
              <Row label={dict.listing2.rooms} value={property.rooms ? formatNumber(property.rooms, locale) : null} />
              <Row label={dict.property.bedrooms} value={String(property.bedrooms)} />
              <Row label={dict.property.bathrooms} value={String(property.bathrooms)} />
              <Row label={dict.listing2.constructionYear} value={property.constructionYear ? String(property.constructionYear) : null} />
              {!isRent && <Row label={dict.listing2.commission} value={property.commission} />}
            </dl>
          </section>

          {property.energy && (
            <section className="card mt-6 p-5" aria-labelledby="energy">
              <h2 id="energy" className="mb-4 text-lg font-bold">{dict.listing2.energyTitle}</h2>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Row label={dict.listing2.energyType} value={dict.listing2.energyTypes[property.energy.certificateType]} />
                <Row label={property.energy.valueElectricity != null ? dict.listing2.energyValueHeat : dict.listing2.energyValue} value={property.energy.value !== null ? formatNumber(property.energy.value, locale) : null} />
                {property.energy.valueElectricity != null && <Row label={dict.listing2.energyValueElectricity} value={formatNumber(property.energy.valueElectricity, locale)} />}
                <Row label={dict.listing2.energyCarrier} value={property.energy.carrier} />
                <Row label={dict.listing2.energyClass} value={property.energy.class} />
                <Row label={dict.listing2.constructionYear} value={property.constructionYear ? String(property.constructionYear) : null} />
              </dl>
            </section>
          )}

          <section className="card mt-6 p-5" aria-labelledby="desc">
            <h2 id="desc" className="mb-3 text-lg font-bold">{dict.property.description}</h2>
            <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300" dir="auto">{property.description}</p>
          </section>

          {property.features.length > 0 && (
            <section className="card mt-6 p-5" aria-labelledby="features">
              <h2 id="features" className="mb-3 text-lg font-bold">{dict.property.features}</h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {property.features.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 text-sm"><FiCheck className="h-4 w-4 text-emerald-700" aria-hidden />{dict.features[f.name] ?? f.name}</li>
                ))}
              </ul>
            </section>
          )}

          {property.latApprox !== null && property.lngApprox !== null && (
            <section className="card mt-6 p-5" aria-labelledby="map">
              <h2 id="map" className="mb-3 text-lg font-bold">{dict.listing2.approxLocation}</h2>
              <MapOptIn lat={property.latApprox} lng={property.lngApprox} />
            </section>
          )}
        </article>

        <aside>
          <div className="card sticky top-24 space-y-5 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">{adv.type === 'COMMERCIAL' ? dict.listing2.advertiserCommercial : dict.listing2.advertiserPrivate}</p>
              <p className="mt-1 flex items-center gap-2 text-lg font-bold">
                {adv.name}
                {adv.agency?.verified && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{dict.listing2.verified}</span>}
              </p>
              {property.publishedAt && <p className="text-xs text-slate-600 dark:text-slate-400">{fmt(dict.property.postedOn, { date: formatDate(property.publishedAt, locale) })}</p>}
            </div>
            <ContactBox property={property} />
            <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {dict.listing2.safetyTip}
            </p>
            {adv.agency && (
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold">{dict.listing2.providerInfo}</summary>
                <dl className="mt-2 space-y-1 text-slate-700 dark:text-slate-300">
                  <dd>{adv.agency.legalName}</dd>
                  <dd>{adv.agency.address}</dd>
                  <dd dir="ltr" className="text-start">{adv.agency.email}{adv.agency.phone ? ` · ${adv.agency.phone}` : ''}</dd>
                  {adv.agency.registerInfo && <dd>{dict.listing2.register}: {adv.agency.registerInfo}</dd>}
                  {adv.agency.vatId && <dd>{dict.listing2.vatId}: {adv.agency.vatId}</dd>}
                  {adv.agency.licenseInfo && <dd>{dict.listing2.licence}: {adv.agency.licenseInfo}</dd>}
                </dl>
              </details>
            )}
          </div>
        </aside>
      </div>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} title={dict.report.title}>
        {reportOpen && <ReportForm targetType="LISTING" targetId={property.id} />}
      </Dialog>
    </div>
  );
}
