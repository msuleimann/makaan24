'use client';

import { useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import type { PropertyImage } from '@/lib/types';


/** Swipeable photo gallery (CSS scroll-snap, works with touch and RTL). */
export default function Gallery({ images, title }: { images: PropertyImage[]; title: string }) {
  const { dict, fmt, dir } = useI18n();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  if (!images.length) {
    return (
      <div className="grid aspect-[16/10] place-items-center rounded-2xl bg-slate-200 text-slate-500 dark:bg-slate-800">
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
      <div className="relative overflow-hidden rounded-2xl bg-slate-900">
        <div ref={track} onScroll={onScroll} className="flex aspect-[16/10] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((img, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img.id}
              src={img.url}
              alt={`${title} — ${fmt(dict.property.photoOf, { index: i + 1, total: images.length })}`}
              className="h-full w-full shrink-0 snap-start object-contain"
              loading={i === 0 ? 'eager' : 'lazy'}
            />
          ))}
        </div>
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} className="absolute start-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 shadow sm:block" aria-label={dict.search.previous}>
              <Prev className="h-5 w-5 text-slate-900" />
            </button>
            <button type="button" onClick={() => go(index + 1)} className="absolute end-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 shadow sm:block" aria-label={dict.search.next}>
              <Next className="h-5 w-5 text-slate-900" />
            </button>
            <span dir="ltr" className="absolute bottom-3 end-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
              {index + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => go(i)}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${i === index ? 'border-brand-600' : 'border-transparent opacity-70'}`}
              aria-label={fmt(dict.property.photoOf, { index: i + 1, total: images.length })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
