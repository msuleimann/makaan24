'use client';

import { KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { FiMapPin, FiX } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import type { PlaceSuggestion } from '@/lib/types';

export interface PlaceValue {
  /** Place key (language-independent) when a suggestion was chosen. */
  place?: string;
  /** Free text when no place matched. */
  q?: string;
}

/**
 * Place field with suggestions while typing (ARIA 1.2 combobox): arrow keys move, Enter chooses,
 * Escape closes. Suggestions show their context ("Mezzeh, Damascus, Syria") so equal names never mix.
 * The chosen place is stored as a key; its label follows the interface language.
 */
export default function PlaceInput({
  value,
  country,
  onChange,
  id,
  label,
  placeholder,
  autoFocus,
}: {
  value: PlaceValue;
  country?: string;
  onChange: (v: PlaceValue) => void;
  id: string;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { dict, locale } = useI18n();
  const listId = useId();
  const [text, setText] = useState(value.q ?? '');
  const [items, setItems] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [searched, setSearched] = useState(false);
  const typed = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  // Label of a chosen place in the current language (also after switching language).
  useEffect(() => {
    if (!value.place) {
      if (!typed.current) setText(value.q ?? '');
      return;
    }
    let live = true;
    api
      .place(value.place, locale)
      .then((p) => live && setText(p.context.split(locale === 'ar' ? '، ' : ', ').slice(0, 2).join(locale === 'ar' ? '، ' : ', ')))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [value.place, value.q, locale]);

  // Suggestions, debounced; only while the user is typing.
  useEffect(() => {
    if (!typed.current) return;
    const q = text.trim();
    if (q.length < 2) {
      setItems([]);
      setSearched(false);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      // All markets are searched; places in the selected country come first. Choosing a place in
      // another country switches the country (with an explanation) instead of hiding the place.
      api
        .places(q, locale)
        .then((all) => {
          if (!live) return;
          const r = country ? [...all.filter((p) => p.countryCode === country), ...all.filter((p) => p.countryCode !== country)] : all;
          setItems(r);
          setActive(r.length ? 0 : -1);
          setSearched(true);
          setOpen(true);
        })
        .catch(() => live && setItems([]));
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [text, locale, country]);

  const choose = (p: PlaceSuggestion) => {
    typed.current = false;
    setOpen(false);
    setItems([]);
    onChange({ place: p.key, q: undefined });
  };

  const commitText = () => {
    if (!typed.current) return;
    typed.current = false;
    setOpen(false);
    onChange({ place: undefined, q: text.trim() || undefined });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && items[active]) {
        e.preventDefault();
        choose(items[active]);
      } else {
        commitText();
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showList = open && typed.current && text.trim().length >= 2;

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <FiMapPin className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          enterKeyHint="search"
          dir="auto"
          className="input pe-10 ps-9"
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            typed.current = true;
            setText(e.target.value);
            if (value.place) onChange({ place: undefined, q: undefined });
          }}
          onKeyDown={onKey}
          onBlur={() => setTimeout(commitText, 120)}
          onFocus={() => items.length && setOpen(true)}
        />
        {(text || value.place) && (
          <button
            type="button"
            className="absolute end-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label={dict.ux.place.clear}
            onClick={() => {
              typed.current = false;
              setText('');
              setItems([]);
              onChange({});
              input.current?.focus();
            }}
          >
            <FiX className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={dict.ux.place.suggestions}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-pop dark:border-slate-700 dark:bg-slate-900"
        >
          {items.length === 0 && searched && <li className="px-3 py-2.5 text-sm text-slate-600 dark:text-slate-400">{dict.ux.place.noMatch}</li>}
          {items.map((p, i) => (
            <li
              key={p.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(p)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 ${i === active ? 'bg-brand-50 dark:bg-slate-800' : ''}`}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-900 dark:text-slate-100">{p.name}</span>
                <span className="block truncate text-xs text-slate-600 dark:text-slate-400">{p.context}</span>
              </span>
              {p.listings > 0 && <span className="num shrink-0 text-xs text-slate-600 dark:text-slate-400">{dict.ux.place.listings.replace('{count}', String(p.listings))}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
