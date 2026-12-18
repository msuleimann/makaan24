'use client';

import { useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { sized, useDataSaver } from '@/lib/data-saver';
import { plural } from '@/lib/plural';
import type { PropertyImage } from '@/lib/types';

/** Swipeable photo gallery (CSS scroll-snap, works with touch and RTL). */
export default function Gallery({ images: all, title, illustration = false }: { images: PropertyImage[]; title: string; illustration?: boolean }) {
  const { dict, fmt, dir } = useI18n();
  // Photos whose file cannot be loaded are left out instead of showing a broken image.
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const usable = all.filter((i) => !broken.has(i.id));
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // Data saver: one small photo first; the rest only when asked for.
  const { saver } = useDataSaver();
  const [expanded, setExpanded] = useState(false);
  const limited = saver && !expanded && usable.length > 1;
  const images = limited ? usable.slice(0, 1) : usable;

  if (!images.length) {
    return (
      <div className="arch-soft grid aspect-[16/10] place-items-center rounded-b-2xl bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
        {dict.property.noPhotos}
      </div>
    );
  }

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const next = (i + images.length) % images.length;
    el.children[next]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    setIndex(next);
  };

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    setIndex(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
  };

  const Prev = dir === 'rtl' ? FiChevronRight : FiChevronLeft;
  const Next = dir === 'rtl' ? FiChevronLeft : FiChevronRight;

  return (
    <div>
      <div className="arch-soft relative overflow-hidden rounded-b-2xl bg-slate-200 dark:bg-slate-800">
        <div ref={track} onScroll={onScroll} tabIndex={0} role="region" aria-label={plural(dict.meta.locale, usable.length, dict.ux.detail.photos)} className="flex aspect-[16/10] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.id}
              src={sized(img.url, saver ? 480 : 960)}
              srcSet={saver ? undefined : `${sized(img.url, 960)} 960w, ${img.url} ${img.width ?? 1600}w`}
              sizes="(min-width: 1024px) 60vw, 100vw"
              alt={`${title} — ${fmt(dict.property.photoOf, { index: i + 1, total: images.length })}`}
              className="h-full w-full shrink-0 snap-start object-cover"
              width={img.width ?? 1200}
              height={img.height ?? 800}
              decoding="async"
              fetchPriority={i === 0 ? 'high' : 'auto'}
              loading={i === 0 ? 'eager' : 'lazy'}
              onError={() => setBroken((b) => new Set(b).add(img.id))}
            />
          ))}
        </div>
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} className="absolute start-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 sm:grid" aria-label={dict.search.previous}>
              <Prev className="h-5 w-5 text-slate-900" />
            </button>
            <button type="button" onClick={() => go(index + 1)} className="absolute end-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 sm:grid" aria-label={dict.search.next}>
              <Next className="h-5 w-5 text-slate-900" />
            </button>
            <span dir="ltr" className="num absolute bottom-3 end-3 rounded-md bg-slate-950/70 px-2 py-1 text-xs font-medium text-white">
              {index + 1} / {images.length}
            </span>
          </>
        )}
        {limited && (
          <button type="button" onClick={() => setExpanded(true)} className="absolute bottom-3 end-3 min-h-[44px] rounded-lg bg-white/95 px-3 text-sm font-medium text-slate-900">
            <span className="num">{fmt(dict.ux.saver.loadPhotos, { n: usable.length })}</span>
          </button>
        )}
        {illustration && <span className="absolute bottom-3 start-3 rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-slate-900">{dict.ux.results.illustration}</span>}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => go(i)}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${i === index ? 'border-brand-600 dark:border-brand-300' : 'border-transparent opacity-75'}`}
              aria-label={fmt(dict.property.photoOf, { index: i + 1, total: images.length })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sized(img.url, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
