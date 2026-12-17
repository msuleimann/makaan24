'use client';

import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { listingHref } from '@/lib/platform';
import { plural } from '@/lib/plural';
import { boxParam, isBox, toApi, type Filters } from '@/lib/search-state';
import type { MapPoint } from '@/lib/types';
import { Alert, Spinner } from './States';

/** Tile server; production should use its own or a contracted provider (see docs/DEPENDENCIES.md). */
export const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Starting views when there is nothing to fit yet. */
const VIEW: Record<string, [number, number, number]> = { SY: [34.8, 38.5, 6], DE: [51.2, 10.4, 6], ALL: [42, 24, 4] };

/**
 * Map of the current results. Markers stand for districts or cities (or the rounded position), never
 * an address. It is an addition to the list, not a replacement: the list below always shows the same
 * results as text, and "Search this area" only adds a removable filter.
 */
export default function ResultsMap({ filters, onSearchArea }: { filters: Filters; onSearchArea: (bbox: string) => void }) {
  const { dict, fmt, dir } = useI18n();
  const t = dict.ux.map;
  const nf = dict.meta.locale;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const userMoved = useRef(false);
  const [moved, setMoved] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [info, setInfo] = useState<{ truncated: boolean; withoutPosition: number; count: number } | null>(null);
  // Markers follow every filter except the map area itself, so moving the map shows what lies around it.
  const { bbox, page: _page, sort: _sort, ...rest } = filters;
  const key = JSON.stringify(rest);

  useEffect(() => {
    let cancelled = false;
    import('leaflet')
      .then((mod) => {
        if (cancelled || !box.current) return;
        const Lf = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as typeof Leaflet);
        L.current = Lf;
        const [lat, lng, zoom] = VIEW[filters.country ?? 'ALL'] ?? VIEW.ALL;
        const m = Lf.map(box.current, { zoomControl: true, attributionControl: true, keyboard: true }).setView([lat, lng], zoom);
        Lf.tileLayer(TILE_URL, { maxZoom: 17, attribution: `<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${t.attribution}</a>` }).addTo(m);
        m.attributionControl.setPrefix(false);
        layer.current = Lf.layerGroup().addTo(m);
        // Only the person's own moves offer "search this area"; fitting the view to results does not.
        m.on('dragstart zoomstart', () => (userMoved.current = true));
        m.on('moveend', () => userMoved.current && setMoved(true));
        map.current = m;
        setState('ready');
      })
      .catch(() => !cancelled && setState('failed'));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state !== 'ready') return;
    let live = true;
    api
      .mapPoints(toApi(rest))
      .then((r) => {
        if (!live || !map.current || !L.current || !layer.current) return;
        draw(r.points);
        setInfo({ truncated: r.truncated, withoutPosition: r.withoutPosition, count: r.points.length });
      })
      .catch(() => live && setInfo(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, key]);

  function draw(points: MapPoint[]) {
    const Lf = L.current!;
    const m = map.current!;
    layer.current!.clearLayers();
    // One marker per position (a district centre can hold many listings).
    const groups = new Map<string, MapPoint[]>();
    for (const p of points) {
      const k = `${p.lat},${p.lng}`;
      groups.set(k, [...(groups.get(k) ?? []), p]);
    }
    const bounds: [number, number][] = [];
    for (const group of groups.values()) {
      const first = group[0];
      const label = group.length > 1 ? plural(nf, group.length, t.listings) : formatPrice(first.price, first.currency, nf);
      // Size comes from the label (CSS); null tells Leaflet not to force a box.
      const icon = Lf.divIcon({ className: 'm24-pin', html: '', iconSize: null as unknown as Leaflet.PointExpression });
      const marker = Lf.marker([first.lat, first.lng], { icon, keyboard: true, title: label, alt: label });
      marker.on('add', () => {
        const el = marker.getElement();
        if (el) {
          el.textContent = label; // text only: titles and prices never become HTML
          el.setAttribute('dir', 'auto');
        }
      });
      marker.bindPopup(() => popup(group), { maxWidth: 280 });
      marker.addTo(layer.current!);
      bounds.push([first.lat, first.lng]);
    }
    const area = isBox(bbox) ? bbox.split(',').map(Number) : null;
    userMoved.current = false;
    if (area) m.fitBounds([[area[1], area[0]], [area[3], area[2]]]);
    else if (bounds.length) m.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 });
    setMoved(false);
  }

  function popup(group: MapPoint[]) {
    const root = document.createElement('div');
    root.setAttribute('dir', dir);
    const list = document.createElement('ul');
    list.className = 'm24-popup';
    for (const p of group.slice(0, 8)) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = listingHref(p.id);
      a.textContent = p.title;
      a.setAttribute('dir', 'auto');
      const price = document.createElement('span');
      price.className = 'num';
      price.textContent = formatPrice(p.price, p.currency, nf) + (p.purpose === 'RENT' ? ` ${dict.ux.card.perMonth}` : '');
      li.append(a, price);
      list.append(li);
    }
    root.append(list);
    if (group.length > 8) {
      const more = document.createElement('p');
      more.textContent = plural(nf, group.length, t.listings);
      root.append(more);
    }
    if (group[0].precision !== 'approx') {
      const note = document.createElement('p');
      note.className = 'm24-note';
      note.textContent = t.precisionNote;
      root.append(note);
    }
    return root;
  }

  const searchHere = () => {
    const b = map.current?.getBounds();
    if (!b) return;
    onSearchArea(boxParam(b.getWest(), b.getSouth(), b.getEast(), b.getNorth()));
  };

  if (state === 'failed') return <Alert kind="info">{t.failed}</Alert>;

  return (
    <div className="space-y-2">
      {/* `isolate`: Leaflet's panes and controls use z-index up to 1000; keep them below the page header. */}
      <div className="relative isolate">
        <div
          ref={box}
          role="region"
          aria-label={t.label}
          className="h-[52dvh] min-h-[280px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 lg:h-[440px]"
        />
        {state === 'loading' && (
          <div className="absolute inset-0 grid place-items-center text-sm text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-2"><Spinner className="h-4 w-4" /> {t.loading}</span>
          </div>
        )}
        {moved && (
          <button type="button" onClick={searchHere} className="btn-primary absolute start-1/2 top-3 z-[1000] -translate-x-1/2 rtl:translate-x-1/2">
            <FiSearch className="h-4 w-4" aria-hidden /> {t.searchArea}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        {t.precisionNote}
        {info?.truncated && <> {fmt(t.truncated, { n: info.count })}</>}
        {!!info?.withoutPosition && <> {fmt(t.noPosition, { n: info.withoutPosition })}</>}
      </p>
    </div>
  );
}
