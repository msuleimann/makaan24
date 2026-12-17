'use client';

import { useRouter } from 'next/navigation';
import { ChangeEvent, FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { api, ApiError, AgencyMembership } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { currenciesFor, MARKET_CODES } from '@/lib/market';
import { parseLocalNumber } from '@/lib/numbers';
import Link from 'next/link';
import { errorMessage } from '@/lib/errors';
import {
  COUNTRIES,
  CURRENCIES,
  ENERGY_CLASSES,
  ENERGY_TYPES,
  PROPERTY_TYPES,
  PURPOSES,
  RESIDENTIAL_TYPES, NON_RESIDENTIAL_TYPES,
  type CountryCode,
  type Property,
  type PropertyInput,
} from '@/lib/types';
import { Alert, Spinner } from './States';

const DRAFT_KEY = 'makaan24.listingDraft';
const COUNTRY_NAMES: Record<CountryCode, string> = { DE: 'Deutschland', SY: 'سوريا', OTHER: '' };

type Num = string;
interface FormState {
  title: string; description: string; purpose: PropertyInput['purpose']; rentPeriod: string; price: Num; currency: PropertyInput['currency'];
  serviceCharges: Num; heatingCosts: Num; heatingInServiceCharges: boolean; deposit: Num; commission: string;
  area: Num; rooms: Num; bedrooms: Num; bathrooms: Num; constructionYear: Num; type: PropertyInput['type'];
  countryCode: CountryCode; country: string; city: string; district: string; postalCode: string; address: string;
  showExactAddress: boolean; showPhone: boolean; showWhatsapp: boolean;
  energyCertificateType: string; energyValue: Num; energyValueElectricity: Num; energyCarrier: string; energyClass: string;
  agencyId: string; featureIds: string[];
}

const s = (v: number | string | null | undefined) => (v === null || v === undefined ? '' : String(v));

function initial(p: Property | undefined, locale: string): FormState {
  const country: CountryCode = p?.countryCode ?? (locale === 'ar' ? 'SY' : 'DE');
  return {
    title: p?.title ?? '', description: p?.description ?? '', purpose: p?.purpose ?? 'RENT', rentPeriod: p?.rentPeriod ?? 'MONTHLY',
    price: s(p?.price), currency: p?.currency ?? (country === 'DE' ? 'EUR' : 'USD'),
    serviceCharges: s(p?.serviceCharges), heatingCosts: s(p?.heatingCosts), heatingInServiceCharges: p?.heatingInServiceCharges ?? false,
    deposit: s(p?.deposit), commission: p?.commission ?? '',
    area: s(p?.area), rooms: s(p?.rooms), bedrooms: s(p?.bedrooms ?? 1), bathrooms: s(p?.bathrooms ?? 1), constructionYear: s(p?.constructionYear),
    type: p?.type ?? 'APARTMENT', countryCode: country, country: p?.country ?? COUNTRY_NAMES[country],
    city: p?.city ?? '', district: p?.district ?? '', postalCode: p?.postalCode ?? '', address: p?.address ?? '',
    showExactAddress: p?.showExactAddress ?? false, showPhone: p?.showPhone ?? false, showWhatsapp: p?.showWhatsapp ?? false,
    energyCertificateType: p?.energy?.certificateType ?? '', energyValue: s(p?.energy?.value), energyValueElectricity: s(p?.energy?.valueElectricity), energyCarrier: p?.energy?.carrier ?? '', energyClass: p?.energy?.class ?? '',
    agencyId: p?.agencyId ?? '', featureIds: p?.features.map((f) => f.id) ?? [],
  };
}

/** Accepts Arabic-Indic digits and local grouping (٨٠٬٠٠٠, 80.000, 80,000). */
const toNum = (v: string) => (v.trim() === '' ? undefined : parseLocalNumber(v));

function Section({ title, hint, children, hidden }: { title: string; hint?: string; children: ReactNode; hidden?: boolean }) {
  return (
    <section className="card p-5 sm:p-6" hidden={hidden}>
      <h2 className="text-lg font-bold">{title}</h2>
      {hint && <p className="hint !mt-1">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/** Steps of a new listing and the fields each one validates. Existing listings show all sections at once. */
const STEPS = [
  { key: 'basics', fields: ['purpose', 'countryCode', 'type', 'title', 'description', 'agencyId'] },
  { key: 'location', fields: ['postalCode', 'city', 'district', 'address', 'country'] },
  { key: 'price', fields: ['price', 'currency', 'serviceCharges', 'heatingCosts', 'deposit', 'commission', 'rentPeriod'] },
  { key: 'details', fields: ['area', 'rooms', 'bedrooms', 'bathrooms', 'constructionYear', 'energyCertificateType', 'energyValue', 'energyValueElectricity', 'energyCarrier', 'energyClass', 'featureIds'] },
  { key: 'contact', fields: ['showExactAddress', 'showPhone', 'showWhatsapp'] },
] as const;
type StepKey = (typeof STEPS)[number]['key'];

/** Listing details form. New listings are saved as drafts first; photos and publishing follow on the edit page. */
export default function ListingForm({ property, onSaved }: { property?: Property; onSaved?: (p: Property) => void }) {
  const { dict, fmt, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const isEdit = !!property;
  const [form, setForm] = useState<FormState>(() => initial(property, locale));
  const [features, setFeatures] = useState<{ id: string; name: string }[]>([]);
  const [agencies, setAgencies] = useState<AgencyMembership[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [step, setStep] = useState(0);
  const [placeHints, setPlaceHints] = useState<{ city: string[]; district: string[] }>({ city: [], district: [] });
  const submitting = useRef(false);
  const wizard = !isEdit;
  const draftKey = isEdit && property ? `${DRAFT_KEY}.${property.id}` : DRAFT_KEY;
  const shown = (k: StepKey) => !wizard || STEPS[step].key === k;

  useEffect(() => {
    api.features().then(setFeatures).catch(() => setFeatures([]));
    api.myAgencies().then(setAgencies).catch(() => setAgencies([]));
  }, []);

  // Local copy of the form (new listings and unsaved edits): survives reloads, app restarts and lost connections.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<FormState> & { _step?: number };
        const { _step, ...values } = parsed;
        setForm({ ...initial(property, locale), ...values });
        if (wizard && typeof _step === 'number') setStep(Math.min(_step, STEPS.length - 1));
        setRestored(true);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dirty = useRef(false);
  const latest = useRef({ form, step });
  latest.current = { form, step };
  const saveDraftNow = useCallback(() => {
    if (isEdit && !dirty.current) return; // nothing to keep until the user changes something
    try {
      localStorage.setItem(draftKey, JSON.stringify({ ...latest.current.form, _step: latest.current.step }));
    } catch {
      /* storage full or unavailable */
    }
  }, [draftKey, isEdit]);
  // Saved shortly after typing, immediately on step changes and submit, and when the page is hidden or closed.
  useEffect(() => {
    const t = setTimeout(saveDraftNow, 300);
    return () => clearTimeout(t);
  }, [form, step, saveDraftNow]);
  useEffect(() => {
    const flush = () => saveDraftNow();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [saveDraftNow]);

  // City and district suggestions from the place list of the property's country (any language works).
  useEffect(() => {
    const t = setTimeout(() => {
      const q = form.city.trim();
      if (q.length < 2 || form.countryCode === 'OTHER') return setPlaceHints((h) => ({ ...h, city: [] }));
      api.places(q, locale, form.countryCode).then((r) => setPlaceHints((h) => ({ ...h, city: r.filter((p) => p.kind === 'city').map((p) => p.name) }))).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [form.city, form.countryCode, locale]);
  useEffect(() => {
    const t = setTimeout(() => {
      const q = form.district.trim();
      if (q.length < 2 || form.countryCode === 'OTHER') return setPlaceHints((h) => ({ ...h, district: [] }));
      api.places(q, locale, form.countryCode).then((r) => setPlaceHints((h) => ({ ...h, district: r.filter((p) => p.kind === 'district').map((p) => p.name) }))).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [form.district, form.countryCode, locale]);

  const set = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    dirty.current = true;
    const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    setForm((f) => ({ ...f, [k]: value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const setCountry = (c: CountryCode) =>
    setForm((f) => {
      const allowed = currenciesFor(c);
      return { ...f, countryCode: c, country: COUNTRY_NAMES[c] || (f.countryCode === 'OTHER' ? f.country : ''), currency: allowed.includes(f.currency) ? f.currency : allowed[0], postalCode: c === 'DE' ? f.postalCode : '' };
    });

  const de = form.countryCode === 'DE';
  const rent = form.purpose === 'RENT';
  const residential = RESIDENTIAL_TYPES.includes(form.type);
  const nonResidential = NON_RESIDENTIAL_TYPES.includes(form.type);
  const building = residential || nonResidential;
  const energyWithValues = form.energyCertificateType === 'DEMAND' || form.energyCertificateType === 'CONSUMPTION';

  const collectErrors = () => {
    const e: Partial<Record<keyof FormState, string>> = {};
    const min = (k: keyof FormState, n: number) => {
      const v = String(form[k] ?? '').trim();
      if (!v) e[k] = dict.form.required;
      else if (v.length < n) e[k] = fmt(dict.form.minLength, { min: n });
    };
    min('title', 5);
    min('description', 20);
    min('address', 3);
    min('city', 2);
    min('country', 2);
    const num = (k: keyof FormState, { int = false, minValue = 0, required = true } = {}) => {
      const raw = String(form[k]).trim();
      if (!raw) {
        if (required) e[k] = dict.form.required;
        return;
      }
      const v = parseLocalNumber(raw);
      if (!Number.isFinite(v) || v < minValue || (int && !Number.isInteger(v))) e[k] = dict.form.invalidNumber;
    };
    num('price');
    num('area', { minValue: 1 });
    num('bedrooms', { int: true });
    num('bathrooms', { int: true });
    num('rooms', { required: false });
    num('constructionYear', { int: true, minValue: 1000, required: false });
    num('serviceCharges', { required: false });
    num('heatingCosts', { required: false });
    num('deposit', { required: false });
    num('energyValue', { required: false });
    num('energyValueElectricity', { required: false });
    if (de && !/^[0-9]{5}$/.test(form.postalCode.trim())) e.postalCode = dict.ux.wizard.postalRequired;
    else if (!de && form.postalCode && !/^[A-Za-z0-9 -]{3,10}$/.test(form.postalCode)) e.postalCode = dict.form.invalidNumber;
    return e;
  };
  const validate = (only?: readonly string[]) => {
    const all = collectErrors();
    const e = only ? Object.fromEntries(Object.entries(all).filter(([k]) => only.includes(k))) : all;
    setErrors(e);
    return Object.keys(e).length === 0;
  };
  const focusFirstError = () => requestAnimationFrame(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
  const goNext = () => {
    setFormError(null);
    if (!validate(STEPS[step].fields)) {
      setFormError(dict.form.checkFields);
      return focusFirstError();
    }
    latest.current = { form, step: Math.min(step + 1, STEPS.length - 1) };
    saveDraftNow();
    setStep((n) => Math.min(n + 1, STEPS.length - 1));
    window.scrollTo({ top: 0 });
  };
  const goBack = () => {
    setErrors({});
    setFormError(null);
    setStep((n) => Math.max(0, n - 1));
    window.scrollTo({ top: 0 });
  };

  const payload = (): PropertyInput => ({
    title: form.title.trim(),
    description: form.description.trim(),
    purpose: form.purpose,
    rentPeriod: rent ? (form.rentPeriod as PropertyInput['rentPeriod']) : undefined,
    price: toNum(form.price)!,
    currency: form.currency,
    serviceCharges: rent ? toNum(form.serviceCharges) : undefined,
    heatingCosts: rent && !form.heatingInServiceCharges ? toNum(form.heatingCosts) : undefined,
    heatingInServiceCharges: rent ? form.heatingInServiceCharges : false,
    deposit: rent ? toNum(form.deposit) : undefined,
    commission: !rent && form.commission.trim() ? form.commission.trim() : undefined,
    area: toNum(form.area)!,
    rooms: toNum(form.rooms),
    bedrooms: Number(form.bedrooms),
    bathrooms: Number(form.bathrooms),
    constructionYear: toNum(form.constructionYear),
    type: form.type,
    countryCode: form.countryCode,
    country: form.country.trim(),
    city: form.city.trim(),
    district: form.district.trim() || undefined,
    postalCode: form.postalCode.trim() || undefined,
    address: form.address.trim(),
    showExactAddress: form.showExactAddress,
    showPhone: form.showPhone,
    showWhatsapp: form.showPhone && form.showWhatsapp,
    energyCertificateType: (de && building && form.energyCertificateType ? form.energyCertificateType : undefined) as PropertyInput['energyCertificateType'],
    energyValue: de && building && energyWithValues ? toNum(form.energyValue) : undefined,
    energyValueElectricity: de && nonResidential && energyWithValues ? toNum(form.energyValueElectricity) : undefined,
    energyCarrier: de && building && energyWithValues && form.energyCarrier.trim() ? form.energyCarrier.trim() : undefined,
    energyClass: de && residential && energyWithValues && form.energyClass ? form.energyClass : undefined,
    agencyId: form.agencyId || undefined,
    featureIds: form.featureIds,
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting.current) return; // prevents double submission on double click/tap
    setFormError(null);
    setNotice(null);
    if (wizard && step < STEPS.length - 1) return goNext();
    saveDraftNow(); // the device copy is current before anything goes over the network
    if (!validate()) {
      setFormError(dict.form.checkFields);
      if (wizard) {
        const bad = STEPS.findIndex((st) => st.fields.some((f) => collectErrors()[f as keyof FormState]));
        if (bad >= 0) setStep(bad);
      }
      return focusFirstError();
    }
    submitting.current = true;
    setBusy(true);
    try {
      setOffline(false);
      if (isEdit && property) {
        const saved = await api.updateProperty(property.id, payload());
        dirty.current = false;
        try {
          localStorage.removeItem(draftKey);
        } catch {
          /* ignore */
        }
        setNotice(dict.form.saved);
        onSaved?.(saved);
      } else {
        const created = await api.createProperty(payload());
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          /* ignore */
        }
        router.replace(`/listings/edit/?id=${created.id}&new=1`);
      }
    } catch (err) {
      // Lost connection: nothing is lost – the form is stored on the device and sent again when online.
      if (err instanceof ApiError && err.status === 0) setOffline(true);
      else setFormError(err instanceof ApiError && err.details?.length ? `${errorMessage(err, dict)} (${err.details.join(', ')})` : errorMessage(err, dict));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!offline) return;
    const retry = () => formRef.current?.requestSubmit();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [offline]);

  const field = (k: keyof FormState) => ({ id: `f-${k}`, 'aria-invalid': errors[k] ? (true as const) : undefined, 'aria-describedby': errors[k] ? `e-${k}` : undefined });
  const err = (k: keyof FormState) => errors[k] && <p id={`e-${k}`} className="field-error">{errors[k]}</p>;
  const opt = <span className="font-normal text-slate-500"> ({dict.common.optional})</span>;
  const check = (k: 'showExactAddress' | 'showPhone' | 'showWhatsapp' | 'heatingInServiceCharges', label: string, hint?: string, disabled = false) => (
    <label className={`flex items-start gap-3 ${disabled ? 'opacity-60' : ''}`}>
      <input type="checkbox" className="mt-0.5 h-5 w-5 rounded border-slate-300 text-brand-600" checked={form[k] && !disabled} onChange={set(k)} disabled={disabled} />
      <span>
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="hint block">{hint}</span>}
      </span>
    </label>
  );

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-6" noValidate>
      {wizard && (
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
            {fmt(dict.ux.wizard.stepOf, { n: step + 1, total: STEPS.length })}: <strong className="text-slate-900 dark:text-slate-100">{dict.ux.wizard.steps[STEPS[step].key]}</strong>
          </p>
          <ol className="mt-2 grid grid-cols-5 gap-1.5" aria-hidden>
            {STEPS.map((st, i) => <li key={st.key} className={`h-1.5 rounded-full ${i <= step ? 'bg-brand-600 dark:bg-brand-300' : 'bg-slate-200 dark:bg-slate-800'}`} />)}
          </ol>
        </div>
      )}
      {restored && (
        <Alert kind="info">
          {isEdit ? dict.ux.wizard.unsavedRestored : dict.listing2.draftRestored}{' '}
          <button type="button" className="font-semibold underline" onClick={() => { localStorage.removeItem(draftKey); setForm(initial(property, locale)); setStep(0); setRestored(false); }}>
            {dict.listing2.discardDraft}
          </button>
        </Alert>
      )}
      {offline && (
        <Alert kind="info">
          {dict.ux.wizard.offline}{' '}
          <button type="submit" className="font-semibold underline">{dict.ux.wizard.retryNow}</button>
        </Alert>
      )}
      {formError && <Alert>{formError}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      <Section title={dict.form.basics} hidden={!shown('basics')}>
        <fieldset>
          <legend className="sr-only">{dict.property.purpose}</legend>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {PURPOSES.map((p) => (
              <button key={p} type="button" onClick={() => setForm((f) => ({ ...f, purpose: p }))} aria-pressed={form.purpose === p}
                className={`rounded-lg py-2.5 text-sm font-semibold ${form.purpose === p ? 'bg-white text-brand-800 shadow-sm dark:bg-slate-900 dark:text-brand-200' : 'text-slate-700 dark:text-slate-300'}`}>
                {dict.purposes[p]}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="f-countryCode">{dict.listing2.country}</label>
            <select className="input" id="f-countryCode" value={form.countryCode} onChange={(e) => setCountry(e.target.value as CountryCode)} aria-describedby="f-country-hint">
              {(form.countryCode === 'OTHER' ? COUNTRIES : MARKET_CODES).map((c) => <option key={c} value={c}>{dict.listing2.countries[c]}</option>)}
            </select>
            <p className="hint" id="f-country-hint">{dict.ux.wizard.countryHint}</p>
          </div>
          <div>
            <label className="label" htmlFor="f-type">{dict.search.type}</label>
            <select className="input" {...field('type')} value={form.type} onChange={set('type')}>
              {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{dict.types[t]}</option>)}
            </select>
          </div>
        </div>
        {agencies.length > 0 && (
          <div>
            <label className="label" htmlFor="f-agencyId">{dict.listing2.agency}</label>
            <select className="input" {...field('agencyId')} value={form.agencyId} onChange={set('agencyId')}>
              <option value="">{dict.listing2.agencyNone}{user ? ` – ${user.name}` : ''}</option>
              {agencies.map((a) => <option key={a.agencyId} value={a.agencyId}>{a.agency.name}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="f-title">{dict.form.title}</label>
          <input className="input" {...field('title')} maxLength={120} value={form.title} onChange={set('title')} dir="auto" />
          {err('title') || <p className="hint">{dict.form.titleHint}</p>}
        </div>
        <div>
          <label className="label" htmlFor="f-description">{dict.form.description}</label>
          <textarea className="input min-h-[150px]" {...field('description')} maxLength={5000} value={form.description} onChange={set('description')} dir="auto" />
          {err('description') || <p className="hint">{dict.form.descriptionHint}</p>}
        </div>
      </Section>

      <Section title={rent ? dict.listing2.totalRent : dict.form.price} hidden={!shown('price')}>
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <div>
            <label className="label" htmlFor="f-price">{rent ? (de ? dict.listing2.baseRent : dict.form.rentHint) : dict.form.price}</label>
            <input className="input" {...field('price')} inputMode="decimal" value={form.price} onChange={set('price')} dir="ltr" />
            {err('price')}
          </div>
          <div>
            <label className="label" htmlFor="f-currency">{dict.search.currency}</label>
            <select className="input" {...field('currency')} value={form.currency} onChange={set('currency')}>
              {(form.countryCode === "OTHER" ? CURRENCIES : currenciesFor(form.countryCode)).map((c) => <option key={c} value={c}>{dict.currencies[c]}</option>)}
            </select>
          </div>
        </div>
        {rent && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="f-serviceCharges">{dict.listing2.serviceCharges}{!de && opt}</label>
                <input className="input" {...field('serviceCharges')} inputMode="decimal" value={form.serviceCharges} onChange={set('serviceCharges')} dir="ltr" />
                {err('serviceCharges')}
              </div>
              <div>
                <label className="label" htmlFor="f-heatingCosts">{dict.listing2.heatingCosts}{opt}</label>
                <input className="input" {...field('heatingCosts')} inputMode="decimal" value={form.heatingCosts} onChange={set('heatingCosts')} dir="ltr" disabled={form.heatingInServiceCharges} />
                {err('heatingCosts')}
              </div>
              <div>
                <label className="label" htmlFor="f-deposit">{dict.listing2.deposit}{!de && opt}</label>
                <input className="input" {...field('deposit')} inputMode="decimal" value={form.deposit} onChange={set('deposit')} dir="ltr" />
                {err('deposit')}
              </div>
            </div>
            {check('heatingInServiceCharges', dict.listing2.heatingIncluded)}
            <div>
              <label className="label" htmlFor="f-rentPeriod">{dict.listing2.rentPeriod}</label>
              <select className="input" {...field('rentPeriod')} value={form.rentPeriod} onChange={set('rentPeriod')}>
                {(['MONTHLY', 'SHORT_TERM'] as const).map((p) => <option key={p} value={p}>{dict.listing2.rentPeriods[p]}</option>)}
              </select>
            </div>
          </>
        )}
        {!rent && (
          <div>
            <label className="label" htmlFor="f-commission">{dict.listing2.commission}{!de && opt}</label>
            <input className="input" {...field('commission')} maxLength={120} value={form.commission} onChange={set('commission')} />
            <p className="hint">{dict.listing2.commissionHint}</p>
          </div>
        )}
      </Section>

      <Section title={dict.form.details} hidden={!shown('details')}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="f-area">{dict.property.area} ({dict.property.areaUnit})</label>
            <input className="input" {...field('area')} inputMode="decimal" value={form.area} onChange={set('area')} dir="ltr" />
            {err('area')}
          </div>
          <div>
            <label className="label" htmlFor="f-rooms">{dict.listing2.rooms}{opt}</label>
            <input className="input" {...field('rooms')} inputMode="decimal" value={form.rooms} onChange={set('rooms')} dir="ltr" />
            {err('rooms')}
          </div>
          <div>
            <label className="label" htmlFor="f-bedrooms">{dict.property.bedrooms}</label>
            <input className="input" {...field('bedrooms')} type="number" min={0} max={100} inputMode="numeric" value={form.bedrooms} onChange={set('bedrooms')} dir="ltr" />
            {err('bedrooms')}
          </div>
          <div>
            <label className="label" htmlFor="f-bathrooms">{dict.property.bathrooms}</label>
            <input className="input" {...field('bathrooms')} type="number" min={0} max={100} inputMode="numeric" value={form.bathrooms} onChange={set('bathrooms')} dir="ltr" />
            {err('bathrooms')}
          </div>
        </div>
        <div className="sm:w-1/2">
          <label className="label" htmlFor="f-constructionYear">{dict.listing2.constructionYear}{!(de && energyWithValues) && opt}</label>
          <input className="input" {...field('constructionYear')} inputMode="numeric" value={form.constructionYear} onChange={set('constructionYear')} dir="ltr" />
          {err('constructionYear')}
        </div>
        {features.length > 0 && (
          <fieldset>
            <legend className="label">{dict.property.features}</legend>
            <div className="flex flex-wrap gap-2">
              {features.map((f) => {
                const on = form.featureIds.includes(f.id);
                return (
                  <button type="button" key={f.id} aria-pressed={on}
                    onClick={() => setForm((x) => ({ ...x, featureIds: on ? x.featureIds.filter((i) => i !== f.id) : [...x.featureIds, f.id] }))}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 hover:border-brand-400 dark:border-slate-600'}`}>
                    {dict.features[f.name] ?? f.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
      </Section>

      {de && building && (
        <Section title={dict.listing2.energyTitle} hint={nonResidential ? dict.listing2.energyHintNonResidential : dict.listing2.energyHint} hidden={!shown('details')}>
          <div>
            <label className="label" htmlFor="f-energyCertificateType">{dict.listing2.energyType}</label>
            <select className="input" {...field('energyCertificateType')} value={form.energyCertificateType} onChange={set('energyCertificateType')}>
              <option value="">—</option>
              {ENERGY_TYPES.map((t) => <option key={t} value={t}>{dict.listing2.energyTypes[t]}</option>)}
            </select>
          </div>
          {energyWithValues && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="f-energyValue">{nonResidential ? dict.listing2.energyValueHeat : dict.listing2.energyValue}</label>
                <input className="input" {...field('energyValue')} inputMode="decimal" value={form.energyValue} onChange={set('energyValue')} dir="ltr" />
                {err('energyValue')}
              </div>
              {nonResidential && (
                <div>
                  <label className="label" htmlFor="f-energyValueElectricity">{dict.listing2.energyValueElectricity}</label>
                  <input className="input" {...field('energyValueElectricity')} inputMode="decimal" value={form.energyValueElectricity} onChange={set('energyValueElectricity')} dir="ltr" />
                  {err('energyValueElectricity')}
                </div>
              )}
              <div>
                <label className="label" htmlFor="f-energyCarrier">{dict.listing2.energyCarrier}</label>
                <input className="input" {...field('energyCarrier')} maxLength={60} value={form.energyCarrier} onChange={set('energyCarrier')} />
              </div>
              {residential && <div>
                <label className="label" htmlFor="f-energyClass">{dict.listing2.energyClass}{opt}</label>
                <select className="input" {...field('energyClass')} value={form.energyClass} onChange={set('energyClass')}>
                  <option value="">—</option>
                  {ENERGY_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <p className="hint">{dict.listing2.energyClassHint}</p>
              </div>}
            </div>
          )}
        </Section>
      )}

      <Section title={dict.form.location} hidden={!shown('location')}>
        <div className={`grid gap-4 ${de ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {de && (
            <div>
              <label className="label" htmlFor="f-postalCode">{dict.listing2.postalCode}</label>
              <input className="input num" {...field('postalCode')} inputMode="numeric" maxLength={5} value={form.postalCode} onChange={set('postalCode')} dir="ltr" autoComplete="postal-code" />
              {err('postalCode')}
            </div>
          )}
          <div>
            <label className="label" htmlFor="f-city">{dict.search.city}</label>
            <input className="input" {...field('city')} list="city-list" maxLength={80} value={form.city} onChange={set('city')} dir="auto" autoComplete="off" />
            <datalist id="city-list">{placeHints.city.map((c) => <option key={c} value={c} />)}</datalist>
            {err('city')}
          </div>
          <div>
            <label className="label" htmlFor="f-district">{dict.listing2.district}{opt}</label>
            <input className="input" {...field('district')} list="district-list" maxLength={80} value={form.district} onChange={set('district')} dir="auto" autoComplete="off" />
            <datalist id="district-list">{placeHints.district.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="f-address">{dict.form.address}</label>
            <input className="input" {...field('address')} maxLength={200} value={form.address} onChange={set('address')} dir="auto" autoComplete="street-address" />
            {err('address')}
          </div>
          {form.countryCode === 'OTHER' && (
            <div>
              <label className="label" htmlFor="f-country">{dict.form.country}</label>
              <input className="input" {...field('country')} maxLength={80} value={form.country} onChange={set('country')} dir="auto" />
              {err('country')}
            </div>
          )}
        </div>
      </Section>

      <Section title={dict.ux.wizard.contactTitle} hidden={!shown('contact')}>
        <p className="text-sm text-slate-700 dark:text-slate-300">{dict.ux.wizard.messagesAlways}</p>
        <div className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
          <p className="num" dir="auto">{user?.publicPhone ? fmt(dict.ux.wizard.phoneOnProfile, { phone: user.publicPhone }) : dict.ux.wizard.noPhone}</p>
          <p className="hint">{dict.ux.wizard.phoneHint}</p>
          <Link href="/account/" className="link mt-1 inline-block text-sm">{dict.ux.wizard.editPhone}</Link>
        </div>
        {check('showPhone', dict.listing2.showPhone, dict.listing2.showPhoneHint, !user?.publicPhone)}
        {check('showWhatsapp', dict.ux.wizard.whatsapp, dict.ux.wizard.whatsappHint, !user?.publicPhone || !form.showPhone)}
        {check('showExactAddress', dict.listing2.showExactAddress, dict.listing2.showExactAddressHint)}
      </Section>

      <div className="sticky bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] z-20 -mx-4 flex gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        {wizard && step > 0 && (
          <button type="button" className="btn-secondary" onClick={goBack}>{dict.ux.wizard.back}</button>
        )}
        <button type="submit" className="btn-primary flex-1 sm:flex-none sm:px-8" disabled={busy} aria-busy={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />}
          {busy ? dict.form.saving : isEdit ? dict.form.saveChanges : step < STEPS.length - 1 ? dict.ux.wizard.next : dict.ux.wizard.saveAndPhotos}
        </button>
      </div>
    </form>
  );
}
