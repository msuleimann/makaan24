'use client';

import { useRouter } from 'next/navigation';
import { ChangeEvent, FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { api, ApiError, AgencyMembership } from '@/lib/api';
import { useAuth } from '@/lib/auth';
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
const CITY_SUGGESTIONS = ['دمشق', 'حلب', 'حمص', 'حماة', 'اللاذقية', 'طرطوس', 'Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt am Main', 'Stuttgart', 'Düsseldorf', 'Saarbrücken', 'Leipzig'];
const COUNTRY_NAMES: Record<CountryCode, string> = { DE: 'Deutschland', SY: 'سوريا', OTHER: '' };

type Num = string;
interface FormState {
  title: string; description: string; purpose: PropertyInput['purpose']; rentPeriod: string; price: Num; currency: PropertyInput['currency'];
  serviceCharges: Num; heatingCosts: Num; heatingInServiceCharges: boolean; deposit: Num; commission: string;
  area: Num; rooms: Num; bedrooms: Num; bathrooms: Num; constructionYear: Num; type: PropertyInput['type'];
  countryCode: CountryCode; country: string; city: string; district: string; postalCode: string; address: string;
  showExactAddress: boolean; showPhone: boolean;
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
    showExactAddress: p?.showExactAddress ?? false, showPhone: p?.showPhone ?? false,
    energyCertificateType: p?.energy?.certificateType ?? '', energyValue: s(p?.energy?.value), energyValueElectricity: s(p?.energy?.valueElectricity), energyCarrier: p?.energy?.carrier ?? '', energyClass: p?.energy?.class ?? '',
    agencyId: p?.agencyId ?? '', featureIds: p?.features.map((f) => f.id) ?? [],
  };
}

const toNum = (v: string) => (v.trim() === '' ? undefined : Number(v.replace(',', '.')));

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      {hint && <p className="hint !mt-1">{hint}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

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
  const submitting = useRef(false);

  useEffect(() => {
    api.features().then(setFeatures).catch(() => setFeatures([]));
    api.myAgencies().then(setAgencies).catch(() => setAgencies([]));
  }, []);

  // Local draft for new listings (survives reloads and app restarts; per device only).
  useEffect(() => {
    if (isEdit) return;
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        setForm({ ...initial(undefined, locale), ...JSON.parse(saved) });
        setRestored(true);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (isEdit) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      } catch {
        /* ignore */
      }
    }, 500);
    return () => clearTimeout(t);
  }, [form, isEdit]);

  const set = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    setForm((f) => ({ ...f, [k]: value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const setCountry = (c: CountryCode) =>
    setForm((f) => ({ ...f, countryCode: c, country: COUNTRY_NAMES[c] || (f.countryCode === 'OTHER' ? f.country : ''), currency: c === 'DE' ? 'EUR' : f.currency === 'EUR' ? 'USD' : f.currency }));

  const de = form.countryCode === 'DE';
  const rent = form.purpose === 'RENT';
  const residential = RESIDENTIAL_TYPES.includes(form.type);
  const nonResidential = NON_RESIDENTIAL_TYPES.includes(form.type);
  const building = residential || nonResidential;
  const energyWithValues = form.energyCertificateType === 'DEMAND' || form.energyCertificateType === 'CONSUMPTION';

  const validate = () => {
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
      const v = Number(raw.replace(',', '.'));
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
    if (form.postalCode && !/^[A-Za-z0-9 -]{3,10}$/.test(form.postalCode)) e.postalCode = dict.form.invalidNumber;
    setErrors(e);
    return Object.keys(e).length === 0;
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
    if (!validate()) {
      setFormError(dict.form.checkFields);
      requestAnimationFrame(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      if (isEdit && property) {
        const saved = await api.updateProperty(property.id, payload());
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
      setFormError(err instanceof ApiError && err.details?.length ? `${errorMessage(err, dict)} (${err.details.join(', ')})` : errorMessage(err, dict));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  const field = (k: keyof FormState) => ({ id: `f-${k}`, 'aria-invalid': errors[k] ? (true as const) : undefined, 'aria-describedby': errors[k] ? `e-${k}` : undefined });
  const err = (k: keyof FormState) => errors[k] && <p id={`e-${k}`} className="field-error">{errors[k]}</p>;
  const opt = <span className="font-normal text-slate-500"> ({dict.common.optional})</span>;
  const check = (k: 'showExactAddress' | 'showPhone' | 'heatingInServiceCharges', label: string, hint?: string) => (
    <label className="flex items-start gap-3">
      <input type="checkbox" className="mt-0.5 h-5 w-5 rounded border-slate-300" checked={form[k]} onChange={set(k)} />
      <span>
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="hint block">{hint}</span>}
      </span>
    </label>
  );

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {restored && (
        <Alert kind="info">
          {dict.listing2.draftRestored}{' '}
          <button type="button" className="font-semibold underline" onClick={() => { localStorage.removeItem(DRAFT_KEY); setForm(initial(undefined, locale)); setRestored(false); }}>
            {dict.listing2.discardDraft}
          </button>
        </Alert>
      )}
      {formError && <Alert>{formError}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      <Section title={dict.form.basics}>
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
            <select className="input" id="f-countryCode" value={form.countryCode} onChange={(e) => setCountry(e.target.value as CountryCode)}>
              {COUNTRIES.map((c) => <option key={c} value={c}>{dict.listing2.countries[c]}</option>)}
            </select>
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

      <Section title={rent ? dict.listing2.totalRent : dict.form.price}>
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <div>
            <label className="label" htmlFor="f-price">{rent ? (de ? dict.listing2.baseRent : dict.form.rentHint) : dict.form.price}</label>
            <input className="input" {...field('price')} inputMode="decimal" value={form.price} onChange={set('price')} dir="ltr" />
            {err('price')}
          </div>
          <div>
            <label className="label" htmlFor="f-currency">{dict.search.currency}</label>
            <select className="input" {...field('currency')} value={form.currency} onChange={set('currency')}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{dict.currencies[c]}</option>)}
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

      <Section title={dict.form.details}>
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
        <Section title={dict.listing2.energyTitle} hint={nonResidential ? dict.listing2.energyHintNonResidential : dict.listing2.energyHint}>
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

      <Section title={dict.form.location}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="f-postalCode">{dict.listing2.postalCode}{opt}</label>
            <input className="input" {...field('postalCode')} maxLength={10} value={form.postalCode} onChange={set('postalCode')} dir="ltr" autoComplete="postal-code" />
            {err('postalCode')}
          </div>
          <div>
            <label className="label" htmlFor="f-city">{dict.search.city}</label>
            <input className="input" {...field('city')} list="city-list" maxLength={80} value={form.city} onChange={set('city')} dir="auto" />
            <datalist id="city-list">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
            {err('city')}
          </div>
          <div>
            <label className="label" htmlFor="f-district">{dict.listing2.district}{opt}</label>
            <input className="input" {...field('district')} maxLength={80} value={form.district} onChange={set('district')} dir="auto" />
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

      <Section title={dict.listing2.privacyTitle}>
        {check('showExactAddress', dict.listing2.showExactAddress, dict.listing2.showExactAddressHint)}
        {check('showPhone', dict.listing2.showPhone, dict.listing2.showPhoneHint)}
      </Section>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button type="submit" className="btn-primary w-full sm:w-auto sm:px-8" disabled={busy} aria-busy={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />}
          {busy ? dict.form.saving : isEdit ? dict.form.saveChanges : dict.listing2.saveDraft}
        </button>
      </div>
    </form>
  );
}
