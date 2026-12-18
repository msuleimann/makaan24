'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { currenciesFor, isMarket, MARKET_CODES, MARKETS } from '@/lib/market';
import { plural } from '@/lib/plural';
import { changeCountry, impliedCurrency, toApi, toQueryString, validate, type Filters, type RemovedField } from '@/lib/search-state';
import { PROPERTY_TYPES } from '@/lib/types';
import PlaceInput from './PlaceInput';

/**
 * The full filter form (sidebar on wide screens, sheet on phones). Works on a draft; the submit button
 * shows the real number of matching listings for the draft before applying it.
 */
export default function SearchFilters({
  initial,
  onApply,
  onReset,
  idPrefix = 'f',
  appliedTotal,
}: {
  initial: Filters;
  onApply: (f: Filters, removed: RemovedField[]) => void;
  onReset: () => void;
  idPrefix?: string;
  /**
   * Result count of the applied filters, reused while the draft is unchanged: a number when the page has it,
   * null while the page is still loading it (then no own request), undefined when the page does not provide it.
   */
  appliedTotal?: number | null;
}) {
  const { dict, fmt } = useI18n();
  const t = dict.ux.filters;
  const [draft, setDraft] = useState<Filters>(initial);
  const [removed, setRemoved] = useState<RemovedField[]>([]);
  const [count, setCount] = useState<number | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const errors = validate(draft);
  const valid = Object.keys(errors).length === 0;

  useEffect(() => setDraft(initial), [initial]);

  // Live result count for the draft (debounced), so the button tells what will happen.
  const unchanged = toQueryString({ ...draft, page: undefined, sort: undefined }) === toQueryString({ ...initial, page: undefined, sort: undefined });
  useEffect(() => {
    if (!valid) return setCount(null);
    // No extra request on page load: the page already knows how many results the applied filters have.
    if (unchanged && appliedTotal !== undefined) return setCount(appliedTotal);
    let live = true;
    setCount(null);
    const timer = setTimeout(() => {
      api
        .listProperties({ ...toApi(draft, 1), page: 1 })
        .then((r) => live && setCount(r.meta.total))
        .catch(() => live && setCount(null));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [draft, valid, unchanged, appliedTotal]);

  const set = (k: keyof Filters, v: string | undefined) => setDraft((d) => ({ ...d, [k]: v || undefined, page: undefined }));
  const country = draft.country;
  const currencies = currenciesFor(country);
  const fixedCurrency = impliedCurrency(country);
  const id = (s: string) => `${idPrefix}-${s}`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return setShowErrors(true);
    onApply(draft, removed);
    setRemoved([]);
  };

  const err = (k: keyof typeof errors) =>
    showErrors && errors[k] ? (
      <p className="field-error" id={id(`${k}-err`)}>
        {errors[k] === 'currency' ? t.currencyNeeded : errors[k] === 'range' ? t.minGreaterThanMax : t.invalidNumber}
      </p>
    ) : null;

  const numberInput = (k: 'minPrice' | 'maxPrice' | 'minArea' | 'maxArea', label: string, group: string) => (
    <div>
      <label className="label" htmlFor={id(k)}>{label}</label>
      <input
        id={id(k)}
        aria-label={`${group}: ${label}`}
        className="input num"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        dir="ltr"
        value={draft[k] ?? ''}
        onChange={(e) => set(k, e.target.value)}
        aria-invalid={showErrors && !!errors[k]}
        aria-describedby={errors[k] ? id(`${k}-err`) : undefined}
      />
      {err(k)}
    </div>
  );

  const buttonText =
    count === null ? t.counting : count === 0 ? t.showNone : count === 1 ? t.showOne : fmt(t.show, { count });

  return (
    <form onSubmit={submit} className="flex h-full flex-col" noValidate>
      <div className="flex-1 space-y-5">
        <fieldset>
          <legend className="label">{t.purpose}</legend>
          <div className="segmented w-full" role="group">
            {[['', t.any], ['SALE', t.buy], ['RENT', t.rent]].map(([v, l]) => (
              <button key={v || 'any'} type="button" aria-pressed={(draft.purpose ?? '') === v} onClick={() => set('purpose', v)}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor={id('country')}>{t.country}</label>
          <select
            id={id('country')}
            className="input"
            value={country ?? ''}
            onChange={(e) => {
              const { next, removed: r } = changeCountry(draft, e.target.value || undefined);
              setDraft(next);
              setRemoved(r);
            }}
          >
            <option value="">{dict.ux.market.all}</option>
            {MARKET_CODES.map((c) => <option key={c} value={c}>{dict.ux.market[c]}</option>)}
          </select>
          {removed.length > 0 && (
            <p className="mt-2 rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-600 dark:bg-slate-800 dark:text-warning-300" role="status">
              {fmt(t.countryChanged, { country: country ? dict.ux.market[country as 'SY'] : dict.ux.market.all, fields: removed.map((f) => t.removed[f]).join(dict.meta.dir === 'rtl' ? '، ' : ', ') })}
            </p>
          )}
        </div>

        <PlaceInput
          id={id('place')}
          label={dict.ux.place.label}
          placeholder={country === 'DE' ? dict.ux.place.placeholderDE : dict.ux.place.placeholder}
          country={country}
          value={{ place: draft.place, q: draft.q }}
          onChange={(v) => {
            const placeCountry = v.place ? (v.place.slice(0, 2).toUpperCase() as 'SY' | 'DE') : undefined;
            setDraft((d) => {
              let next: Filters = { ...d, place: v.place, q: v.q, page: undefined };
              if (placeCountry && placeCountry !== d.country) {
                const changed = changeCountry(next, placeCountry);
                next = { ...changed.next, place: v.place };
                setRemoved(changed.removed.filter((f) => f !== 'place'));
              }
              return next;
            });
          }}
        />

        {isMarket(country) && MARKETS[country].postalCode && (
          <div>
            <label className="label" htmlFor={id('plz')}>{t.postalCode}</label>
            <input id={id('plz')} className="input num" inputMode="numeric" maxLength={5} dir="ltr" value={draft.postalCode ?? ''} onChange={(e) => set('postalCode', e.target.value.replace(/\D/g, ''))} />
          </div>
        )}

        <div>
          <label className="label" htmlFor={id('type')}>{t.type}</label>
          <select id={id('type')} className="input" value={draft.type ?? ''} onChange={(e) => set('type', e.target.value)}>
            <option value="">{t.any}</option>
            {PROPERTY_TYPES.map((x) => <option key={x} value={x}>{dict.types[x]}</option>)}
          </select>
        </div>

        <fieldset className="space-y-3">
          <legend className="label">{t.budget}</legend>
          {fixedCurrency ? (
            <p className="hint !mt-0">{t.currencyFixed}</p>
          ) : (
            <div>
              <label className="sr-only" htmlFor={id('cur')}>{t.currency}</label>
              <select
                id={id('cur')}
                className="input"
                value={draft.currency ?? ''}
                onChange={(e) => set('currency', e.target.value)}
                aria-invalid={showErrors && !!errors.currency}
                aria-describedby={id('cur-hint')}
              >
                <option value="">{t.chooseCurrency}</option>
                {currencies.map((c) => <option key={c} value={c}>{dict.currencies[c]}</option>)}
              </select>
              <p className="hint" id={id('cur-hint')}>{country === 'SY' ? t.currencyMarketHint : t.currencyNeeded}</p>
              {err('currency')}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {numberInput('minPrice', t.from, t.budget)}
            {numberInput('maxPrice', t.to, t.budget)}
          </div>
          {err('range')}
          <p className="hint !mt-0">{t.numbersHint}</p>
        </fieldset>

        <div>
          <label className="label" htmlFor={id('rooms')}>{t.rooms}</label>
          <select id={id('rooms')} className="input" value={draft.rooms ?? ''} onChange={(e) => set('rooms', e.target.value)}>
            <option value="">{t.any}</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{plural(dict.meta.locale, n, dict.ux.card.rooms)}+</option>)}
          </select>
        </div>

        <fieldset>
          <legend className="label">{t.area}</legend>
          <div className="grid grid-cols-2 gap-3">
            {numberInput('minArea', t.from, t.area)}
            {numberInput('maxArea', t.to, t.area)}
          </div>
        </fieldset>
      </div>

      <div className="sticky bottom-0 -mx-1 mt-6 flex gap-2 border-t border-slate-200 bg-slate-50 px-1 pb-1 pt-3 dark:border-slate-800 dark:bg-slate-950">
        <button type="submit" className="btn-primary flex-1" aria-live="polite">
          {buttonText}
        </button>
        <button type="button" className="btn-ghost" onClick={onReset}>
          {t.reset}
        </button>
      </div>
    </form>
  );
}
