'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FaWhatsapp } from 'react-icons/fa';
import { FiAlertTriangle, FiCheck, FiEdit2, FiFlag, FiMapPin, FiMessageSquare, FiPhone, FiShare2 } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatNumber, formatPrice, phoneDigits } from '@/lib/format';
import { shortLocation } from '@/lib/listing-text';
import type { MapPosition, Property } from '@/lib/types';
import { CompareButton } from './Compare';
import Dialog from './Dialog';
import Gallery from './Gallery';
import SaveButton from './SaveButton';
import ReportForm from './ReportForm';
import { Alert, Spinner } from './States';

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
        <div className={`grid gap-2 ${property.advertiser.whatsapp ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <a href={`tel:${phone}`} className="btn-secondary"><FiPhone className="h-4 w-4" aria-hidden /> {dict.property.call}</a>
          {property.advertiser.whatsapp && <a href={`https://wa.me/${phone.replace('+', '')}`} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            <FaWhatsapp className="h-4 w-4" aria-hidden /> {dict.property.whatsapp}
          </a>}
        </div>
      )}
    </div>
  );
}

function MapOptIn({ lat, lng, precision }: { lat: number; lng: number; precision: MapPosition['precision'] }) {
  const { dict } = useI18n();
  const [show, setShow] = useState(false);
  // The view widens with the uncertainty: rounded position, district, or whole city.
  const d = precision === 'approx' ? 0.01 : precision === 'district' ? 0.02 : 0.06;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik`;
  return show ? (
    <iframe title={dict.listing2.approxLocation} src={src} className="h-64 w-full rounded-xl border border-slate-200 dark:border-slate-800" loading="lazy" referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" />
  ) : (
    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm dark:border-slate-700">
      <p className="text-slate-600 dark:text-slate-400">{dict.listing2.mapNotice}</p>
      <button type="button" className="btn-secondary mt-3" onClick={() => setShow(true)}>{dict.listing2.loadMap}</button>
    </div>
  );
}

/** A label/value pair in the key-facts list; skipped when there is no value. */
function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="border-t border-slate-200 py-3 dark:border-slate-800">
      <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="num mt-0.5 font-medium text-slate-900 dark:text-slate-100" dir="auto">{value}</dd>
    </div>
  );
}

/** Listing detail used by the SSR web page and by the app's client page. */
export default function PropertyView({ initial }: { initial: Property }) {
  const { dict, fmt, locale } = useI18n();
  const t = dict.ux.detail;
  const { user } = useAuth();
  const router = useRouter();
  const [property, setProperty] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [fromSearch, setFromSearch] = useState(false);
  const nf = dict.meta.locale;

  // Reload with credentials: owners and staff get the private view.
  useEffect(() => {
    if (!user) return;
    api.getProperty(initial.id).then(setProperty).catch(() => {});
  }, [user, initial.id]);

  useEffect(() => {
    if (initial.status === 'PUBLISHED') api.recordView(initial.id);
    try {
      setFromSearch(!!document.referrer && new URL(document.referrer).origin === window.location.origin && new URL(document.referrer).pathname.startsWith('/search'));
    } catch {
      /* ignore */
    }
  }, [initial.id, initial.status]);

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
  const money = (v: number | null | undefined) => (v === null || v === undefined ? null : formatPrice(v, property.currency, nf));
  const location = [property.address, shortLocation(property, locale), property.postalCode && property.placeNames ? property.postalCode : null].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
  const adv = property.advertiser;
  const phone = adv.phone ? phoneDigits(adv.phone) : null;
  const facts: [string, string | null][] = [
    [dict.property.type, dict.types[property.type]],
    [dict.property.area, `${formatNumber(property.area, nf)} ${dict.property.areaUnit}`],
    [dict.listing2.rooms, property.rooms ? formatNumber(property.rooms, nf) : null],
    [dict.property.bedrooms, property.bedrooms ? formatNumber(property.bedrooms, nf) : null],
    [dict.property.bathrooms, property.bathrooms ? formatNumber(property.bathrooms, nf) : null],
    [dict.listing2.constructionYear, property.constructionYear ? String(property.constructionYear) : null],
  ];

  return (
    <div className="container-page pb-40 pt-4 sm:pt-6 md:pb-12">
      <div className="mb-4 flex items-center justify-between gap-3">
        {fromSearch ? (
          <button type="button" className="link inline-flex min-h-[44px] items-center text-sm" onClick={() => router.back()}>{t.back}</button>
        ) : (
          <Link href="/search/" className="link inline-flex min-h-[44px] items-center text-sm">{t.back}</Link>
        )}
        <div className="flex gap-1">
          <button type="button" onClick={share} className="btn-ghost !min-h-[44px] !px-3 text-sm"><FiShare2 className="h-4 w-4" aria-hidden /> {copied ? dict.property.linkCopied : dict.property.share}</button>
        </div>
      </div>

      {property.canManage && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <span>
            <strong>{dict.statuses[property.status]}</strong>: {fmt(dict.listing2.statusHelp[property.status] ?? '', { reason: property.statusReason ?? '' })}
          </span>
          {property.canEdit && <Link href={`/listings/edit/?id=${property.id}`} className="btn-primary !min-h-[44px] !py-1.5"><FiEdit2 className="h-4 w-4" aria-hidden /> {dict.listing2.editListing}</Link>}
        </div>
      )}
      {property.isDemo && <p className="mb-4 rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-600 dark:bg-slate-900 dark:text-warning-300">{t.demoNotice}</p>}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <article className="min-w-0">
          <Gallery images={property.images} title={property.title} illustration={property.isDemo} />

          <header className="mt-6">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {dict.purposes[property.purpose]}{locale === 'ar' ? '، ' : ', '}{dict.types[property.type]}
              {property.featured && <span className="ms-2 rounded-md bg-slate-900 px-1.5 py-0.5 text-xs text-white dark:bg-slate-700">{dict.ux.results.sponsored}</span>}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl" dir="auto">{property.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <FiMapPin className="h-4 w-4 shrink-0" aria-hidden />
              <span dir="auto">{location}</span>
            </p>
          </header>

          <section className="mt-6" aria-labelledby="price">
            <h2 id="price" className="sr-only">{t.price}</h2>
            <p className="num text-3xl font-semibold text-slate-900 dark:text-slate-50">
              {money(property.price)}
              {isRent && <span className="ms-2 text-base font-normal text-slate-600 dark:text-slate-400">{dict.ux.card.perMonth}</span>}
            </p>
            {!isRent && property.pricePerSqm ? <p className="num mt-1 text-sm text-slate-600 dark:text-slate-400">{fmt(t.pricePerSqm, { amount: formatPrice(property.pricePerSqm, property.currency, nf) })}</p> : null}
            {isRent && (property.serviceCharges != null || property.deposit != null) && (
              <dl className="mt-4 grid max-w-xl grid-cols-2 gap-x-6 sm:grid-cols-3">
                <Fact label={t.baseRent} value={money(property.price)} />
                <Fact label={t.serviceCharges} value={money(property.serviceCharges)} />
                <Fact label={t.heating} value={property.heatingInServiceCharges ? t.heatingIncluded : money(property.heatingCosts)} />
                <Fact label={t.totalRent} value={money(property.totalRent)} />
                <Fact label={t.deposit} value={money(property.deposit)} />
              </dl>
            )}
            {!isRent && property.commission && <dl className="mt-2 max-w-xl"><Fact label={t.commission} value={property.commission} /></dl>}
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{fmt(t.originalCurrency, { currency: dict.currencies[property.currency] })}</p>
          </section>

          {!!property.priceHistory?.length && (
            <section className="mt-8" aria-labelledby="history">
              <h2 id="history" className="text-lg">{dict.ux.history.title}</h2>
              <ol className="mt-2 space-y-1.5">
                {property.priceHistory.map((c) => (
                  <li key={c.changedAt} className="num text-sm text-slate-800 dark:text-slate-200">
                    {fmt(dict.ux.history.changed, { date: formatDate(c.changedAt, nf), from: formatPrice(c.oldPrice, c.oldCurrency, nf), to: formatPrice(c.newPrice, c.newCurrency, nf) })}
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{dict.ux.history.note}</p>
            </section>
          )}

          <section className="mt-8" aria-labelledby="facts">
            <h2 id="facts" className="text-lg">{t.facts}</h2>
            <dl className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-3">
              {facts.map(([l, v]) => <Fact key={l} label={l} value={v} />)}
            </dl>
          </section>

          <section className="mt-8" aria-labelledby="desc">
            <h2 id="desc" className="text-lg">{dict.property.description}</h2>
            <p className="mt-2 max-w-prose whitespace-pre-line text-slate-800 dark:text-slate-200" dir="auto">{property.description}</p>
          </section>

          {property.features.length > 0 && (
            <section className="mt-8" aria-labelledby="features">
              <h2 id="features" className="text-lg">{dict.property.features}</h2>
              <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
                {property.features.map((f) => (
                  <li key={f.id} className="flex items-center gap-2 text-sm"><FiCheck className="h-4 w-4 text-brand-600 dark:text-brand-300" aria-hidden />{dict.features[f.name] ?? f.name}</li>
                ))}
              </ul>
            </section>
          )}

          {property.energy && (
            <section className="mt-8" aria-labelledby="energy">
              <h2 id="energy" className="text-lg">{dict.listing2.energyTitle}</h2>
              <dl className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-3">
                <Fact label={dict.listing2.energyType} value={dict.listing2.energyTypes[property.energy.certificateType]} />
                <Fact label={property.energy.valueElectricity != null ? dict.listing2.energyValueHeat : dict.listing2.energyValue} value={property.energy.value !== null ? formatNumber(property.energy.value, nf) : null} />
                {property.energy.valueElectricity != null && <Fact label={dict.listing2.energyValueElectricity} value={formatNumber(property.energy.valueElectricity, nf)} />}
                <Fact label={dict.listing2.energyCarrier} value={property.energy.carrier} />
                <Fact label={dict.listing2.energyClass} value={property.energy.class} />
              </dl>
            </section>
          )}

          <section className="mt-8" aria-labelledby="location">
            <h2 id="location" className="text-lg">{t.location}</h2>
            <p className="mt-2 text-slate-800 dark:text-slate-200" dir="auto">{location}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.approx}</p>
            {property.map && (
              <div className="mt-3">
                {property.map.precision !== 'approx' && <p className="mb-2 text-sm text-slate-600 dark:text-slate-400">{dict.ux.map.precisionNote}</p>}
                <MapOptIn lat={property.map.lat} lng={property.map.lng} precision={property.map.precision} />
              </div>
            )}
          </section>

          <p className="mt-8">
            <button type="button" onClick={() => setReportOpen(true)} className="link inline-flex min-h-[44px] items-center gap-1.5 text-sm"><FiFlag className="h-4 w-4" aria-hidden /> {t.report}</button>
          </p>
        </article>

        <aside id="contact" aria-labelledby="adv-title" className="scroll-mt-24">
          <div className="space-y-5 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
            <div className="flex flex-wrap gap-2">
              <div className="hidden md:block"><SaveButton id={property.id} title={property.title} variant="inline" /></div>
              {property.status === 'PUBLISHED' && <CompareButton id={property.id} title={property.title} variant="inline" />}
            </div>
            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 id="adv-title" className="text-sm font-normal text-slate-600 dark:text-slate-400">{adv.type === 'COMMERCIAL' ? t.commercialAdvertiser : t.privateAdvertiser}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-lg font-semibold">
                {adv.name}
                {adv.agency?.verified && <span className="rounded-md bg-success-50 px-2 py-0.5 text-xs font-medium text-success-600 dark:bg-slate-800 dark:text-success-300">{t.verified}</span>}
                {adv.agency?.verified && (
                  <span className="block w-full text-xs font-normal text-slate-600 dark:text-slate-400">
                    {fmt(t.verifiedNote, { date: adv.agency.verifiedAt ? fmt(t.verifiedOn, { date: formatDate(adv.agency.verifiedAt, nf) }) : '' })}
                  </span>
                )}
              </p>
              {property.publishedAt && <p className="text-sm text-slate-600 dark:text-slate-400">{fmt(dict.property.postedOn, { date: formatDate(property.publishedAt, nf) })}</p>}
            </div>
            <ContactBox property={property} />
            <p className="flex gap-2 border-t border-slate-200 pt-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
              <FiAlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warning-600 dark:text-warning-300" aria-hidden /> {dict.listing2.safetyTip}
            </p>
            {adv.agency && (
              <details className="text-sm">
                <summary className="cursor-pointer font-medium">{dict.listing2.providerInfo}</summary>
                <dl className="mt-2 space-y-1 text-slate-700 dark:text-slate-300">
                  <dd>{adv.agency.legalName}</dd>
                  <dd>{adv.agency.address}</dd>
                  <dd dir="ltr" className="text-start">{adv.agency.email}{adv.agency.phone ? `, ${adv.agency.phone}` : ''}</dd>
                  {adv.agency.registerInfo && <dd>{dict.listing2.register}: {adv.agency.registerInfo}</dd>}
                  {adv.agency.vatId && <dd>{dict.listing2.vatId}: {adv.agency.vatId}</dd>}
                  {adv.agency.licenseInfo && <dd>{dict.listing2.licence}: {adv.agency.licenseInfo}</dd>}
                </dl>
              </details>
            )}
          </div>
        </aside>
      </div>

      {/* Phone: contact bar above the bottom navigation; the page has extra bottom padding so nothing is covered. */}
      <div className="fixed inset-x-0 z-30 border-t border-slate-200 bg-slate-50/95 px-4 py-2.5 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95 md:hidden" style={{ bottom: 'calc(var(--bottom-nav-h) + env(safe-area-inset-bottom))' }}>
        <div className="flex items-center gap-2">
          <SaveButton id={property.id} title={property.title} variant="inline" />
          <a href="#contact" className="btn-primary flex-1"><FiMessageSquare className="h-4 w-4" aria-hidden />{t.message}</a>
          {phone && <a href={`tel:${phone}`} className="btn-secondary"><FiPhone className="h-4 w-4" aria-hidden /><span className="sr-only sm:not-sr-only">{t.call}</span></a>}
        </div>
      </div>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} title={dict.report.title}>
        {reportOpen && <ReportForm targetType="LISTING" targetId={property.id} />}
      </Dialog>
    </div>
  );
}
