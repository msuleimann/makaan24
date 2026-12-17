'use client';

import { useRouter } from 'next/navigation';
import { ChangeEvent, FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { FiImage, FiTrash2 } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { prepareImage } from '@/lib/images';
import {
  CURRENCIES,
  MAX_IMAGES,
  PROPERTY_TYPES,
  PURPOSES,
  type Property,
  type PropertyImage,
  type PropertyInput,
  type PropertyStatus,
} from '@/lib/types';
import ImageManager, { checkFiles } from './ImageManager';
import { Alert, Spinner } from './States';

const CITY_SUGGESTIONS = ['دمشق', 'حلب', 'حمص', 'حماة', 'اللاذقية', 'طرطوس', 'إدلب', 'درعا', 'السويداء', 'دير الزور', 'الحسكة', 'القامشلي', 'الرقة', 'Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt am Main', 'Stuttgart', 'Düsseldorf', 'Saarbrücken', 'Leipzig', 'Essen', 'Dortmund'];
const STATUSES: PropertyStatus[] = ['AVAILABLE', 'PENDING', 'SOLD', 'RENTED'];

type FormState = Omit<PropertyInput, 'price' | 'area' | 'bedrooms' | 'bathrooms'> & {
  price: string;
  area: string;
  bedrooms: string;
  bathrooms: string;
};

const empty: FormState = {
  title: '',
  description: '',
  purpose: 'SALE',
  price: '',
  currency: 'USD',
  area: '',
  bedrooms: '2',
  bathrooms: '1',
  type: 'APARTMENT',
  address: '',
  city: '',
  country: '',
  featureIds: [],
  status: 'AVAILABLE',
};

function fromProperty(p: Property): FormState {
  return {
    title: p.title,
    description: p.description,
    purpose: p.purpose,
    price: String(p.price),
    currency: p.currency,
    area: String(p.area),
    bedrooms: String(p.bedrooms),
    bathrooms: String(p.bathrooms),
    type: p.type,
    address: p.address,
    city: p.city,
    country: p.country,
    featureIds: p.features.map((f) => f.feature.id),
    status: p.status,
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export default function ListingForm({ property }: { property?: Property }) {
  const { dict, fmt, locale } = useI18n();
  const router = useRouter();
  const isEdit = !!property;
  const [form, setForm] = useState<FormState>(() => (property ? fromProperty(property) : { ...empty, currency: locale === 'de' ? 'EUR' : 'USD', country: locale === 'de' ? 'Deutschland' : locale === 'ar' ? 'سوريا' : '' }));
  const [features, setFeatures] = useState<{ id: string; name: string }[]>([]);
  const [images, setImages] = useState<PropertyImage[]>(property?.images ?? []);
  const [pending, setPending] = useState<{ file: File; url: string }[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.features().then(setFeatures).catch(() => setFeatures([]));
  }, []);

  useEffect(() => () => pending.forEach((p) => URL.revokeObjectURL(p.url)), [pending]);

  const set = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const toggleFeature = (id: string) =>
    setForm((f) => ({ ...f, featureIds: f.featureIds.includes(id) ? f.featureIds.filter((x) => x !== id) : [...f.featureIds, id] }));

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
    const num = (k: keyof FormState, { int = false, minValue = 0 } = {}) => {
      const raw = String(form[k]).replace(',', '.').trim();
      const v = Number(raw);
      if (!raw) e[k] = dict.form.required;
      else if (!Number.isFinite(v) || v < minValue || (int && !Number.isInteger(v))) e[k] = dict.form.invalidNumber;
    };
    num('price');
    num('area', { minValue: 1 });
    num('bedrooms', { int: true });
    num('bathrooms', { int: true });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const payload = (): PropertyInput => ({
    title: form.title.trim(),
    description: form.description.trim(),
    purpose: form.purpose,
    price: Number(form.price.replace(',', '.')),
    currency: form.currency,
    area: Number(form.area.replace(',', '.')),
    bedrooms: Number(form.bedrooms),
    bathrooms: Number(form.bathrooms),
    type: form.type,
    address: form.address.trim(),
    city: form.city.trim(),
    country: form.country.trim(),
    featureIds: form.featureIds,
    ...(isEdit ? { status: form.status } : {}),
  });

  const addPending = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    const checked = checkFiles(picked, pending.length, dict, fmt);
    if (checked.error) return setFormError(checked.error);
    setFormError(null);
    setPending((p) => [...p, ...picked.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    if (!validate()) {
      setFormError(dict.form.checkFields);
      document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      if (isEdit && property) {
        await api.updateProperty(property.id, payload());
        setNotice(dict.form.saved);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const created = await api.createProperty(payload());
        if (pending.length) {
          const files = await Promise.all(pending.map((p) => prepareImage(p.file)));
          try {
            for (let i = 0; i < files.length; i += 5) await api.uploadImages(created.id, files.slice(i, i + 5));
          } catch {
            // The listing exists; let the user retry the photos on the edit page.
            router.replace(`/listings/edit/?id=${created.id}&photos=failed`);
            return;
          }
        }
        router.replace(`/property/?id=${created.id}`);
      }
    } catch (err) {
      setFormError(errorMessage(err, dict));
    } finally {
      setBusy(false);
    }
  };

  const field = (k: keyof FormState) => ({
    id: `f-${k}`,
    'aria-invalid': errors[k] ? (true as const) : undefined,
    'aria-describedby': errors[k] ? `e-${k}` : undefined,
  });
  const err = (k: keyof FormState) => errors[k] && <p id={`e-${k}`} className="field-error">{errors[k]}</p>;

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {formError && <Alert>{formError}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      <Section title={dict.form.basics}>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {PURPOSES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setForm((f) => ({ ...f, purpose: p }))}
              className={`rounded-lg py-2.5 text-sm font-semibold ${form.purpose === p ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-900 dark:text-brand-300' : 'text-slate-600 dark:text-slate-300'}`}
              aria-pressed={form.purpose === p}
            >
              {dict.purposes[p]}
            </button>
          ))}
        </div>
        <div>
          <label className="label" htmlFor="f-type">{dict.search.type}</label>
          <select className="input" {...field('type')} value={form.type} onChange={set('type')}>
            {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{dict.types[t]}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-title">{dict.form.title}</label>
          <input className="input" {...field('title')} maxLength={120} value={form.title} onChange={set('title')} dir="auto" />
          {err('title') || <p className="hint">{dict.form.titleHint}</p>}
        </div>
        <div>
          <label className="label" htmlFor="f-description">{dict.form.description}</label>
          <textarea className="input min-h-[140px]" {...field('description')} maxLength={5000} value={form.description} onChange={set('description')} dir="auto" />
          {err('description') || <p className="hint">{dict.form.descriptionHint}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <div>
            <label className="label" htmlFor="f-price">{form.purpose === 'RENT' ? dict.form.rentHint : dict.form.price}</label>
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
        {isEdit && (
          <div>
            <label className="label" htmlFor="f-status">{dict.form.status}</label>
            <select className="input" {...field('status')} value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s} value={s}>{dict.statuses[s]}</option>)}
            </select>
          </div>
        )}
      </Section>

      <Section title={dict.form.details}>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label" htmlFor="f-area">{dict.property.area} ({dict.property.areaUnit})</label>
            <input className="input" {...field('area')} inputMode="decimal" value={form.area} onChange={set('area')} dir="ltr" />
            {err('area')}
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
        {features.length > 0 && (
          <fieldset>
            <legend className="label">{dict.property.features}</legend>
            <div className="flex flex-wrap gap-2">
              {features.map((f) => {
                const on = form.featureIds.includes(f.id);
                return (
                  <button
                    type="button"
                    key={f.id}
                    onClick={() => toggleFeature(f.id)}
                    aria-pressed={on}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 hover:border-brand-400 dark:border-slate-700'}`}
                  >
                    {dict.features[f.name] ?? f.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
      </Section>

      <Section title={dict.form.location}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="f-city">{dict.search.city}</label>
            <input className="input" {...field('city')} list="city-list" maxLength={80} value={form.city} onChange={set('city')} dir="auto" />
            <datalist id="city-list">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
            {err('city')}
          </div>
          <div>
            <label className="label" htmlFor="f-country">{dict.form.country}</label>
            <input className="input" {...field('country')} maxLength={80} value={form.country} onChange={set('country')} dir="auto" />
            {err('country')}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="f-address">{dict.form.address}</label>
          <input className="input" {...field('address')} maxLength={200} value={form.address} onChange={set('address')} dir="auto" />
          {err('address')}
        </div>
      </Section>

      <Section title={dict.form.photos}>
        {isEdit && property ? (
          <ImageManager propertyId={property.id} images={images} onChange={setImages} />
        ) : (
          <>
            <p className="hint !mt-0">{fmt(dict.form.photosHint, { max: MAX_IMAGES })}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {pending.map((p, i) => (
                <figure key={p.url} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.file.name} className="h-full w-full object-cover" />
                  {i === 0 && <span className="absolute start-2 top-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">{dict.form.cover}</span>}
                  <button
                    type="button"
                    onClick={() => setPending((list) => list.filter((x) => x !== p))}
                    className="absolute bottom-2 end-2 rounded-lg bg-white/90 p-2 text-red-600"
                    aria-label={dict.form.removePhoto}
                  >
                    <FiTrash2 className="h-4 w-4" />
                  </button>
                </figure>
              ))}
              {pending.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 text-sm font-medium text-slate-600 hover:border-brand-400 hover:text-brand-600 dark:border-slate-700 dark:text-slate-400"
                >
                  <FiImage className="h-6 w-6" />
                  {dict.form.addPhotos}
                </button>
              )}
            </div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple hidden onChange={addPending} />
          </>
        )}
      </Section>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button type="submit" className="btn-primary w-full sm:w-auto sm:px-8" disabled={busy}>
          {busy && <Spinner className="h-4 w-4 text-white" />}
          {busy ? dict.form.saving : isEdit ? dict.form.saveChanges : dict.form.publish}
        </button>
      </div>
    </form>
  );
}
