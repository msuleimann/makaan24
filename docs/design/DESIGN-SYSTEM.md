# Makaan24 design system

Defined in code: `frontend/tailwind.config.js` (tokens) and `frontend/src/app/globals.css` (base styles,
components). Components use token names only.

## Identity

- **Mark**: a Damascene arch window with the digits 2 and 4 drawn as one stroke weight
  (`frontend/src/components/Logo.tsx`, `scripts/icon.svg`, `scripts/favicon.svg`). Original drawing, no house pictogram.
  It is readable at 16 px and works in one colour (black arch, white digits). Wordmark: “مكان24” in Arabic, “Makaan24” otherwise.
- **Signature shape**: the arch also frames key images (`.arch` / `.arch-soft`: rounded top edge only) and the
  home illustration (`CourtyardArt`, original SVG: courtyard with iwan arches, fountain and lemon tree).
- No flags, no tourist ornaments, no gradients, no dotted backgrounds, no heavy shadows.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| brand-600 | #123B36 | (button: brand-500 #2A6E62) | primary action, identity |
| brand-300 | – | #86C2B4 | links and accents on dark |
| slate-50 | #F7F6F2 | – | warm canvas |
| white | #FFFFFF | slate-900 #202421 | content surfaces |
| slate-200 | #E5E4DE | slate-800 #2B2F2C | lines |
| slate-900 | #202421 | slate-100 | text |
| slate-500 | #6B6E68 | slate-400 #A3A39B | secondary text |
| copper-500 | #B85C38 | copper-300 | small accents (saved heart, illustration details) |
| success / warning / danger | #1E6B3A / #8A5A00 / #B42318 | -300 variants | status |

Checked contrast (WCAG 2.2 AA, 4.5:1 for text): ink on canvas 14.5, brand on canvas 11.4, white on brand 12.3,
secondary text on canvas 4.8 / on white 5.2, copper on white 4.5 (copper on canvas only 4.2 → not used for text),
dark: ink 15.0, secondary 7.8, brand-300 8.9, white on dark button 6.0. Automated: axe-core with WCAG 2.0/2.1/2.2 A+AA
rules, 0 serious/critical findings on home, search and detail at 360/390/768/1440 px, light and dark (`e2e/journeys.mjs`).

## Type

- IBM Plex Sans (Latin) + IBM Plex Sans Arabic, self-hosted via Fontsource (no Google requests). Same family, so mixed
  Arabic/Latin lines (e.g. “شقة في Neukölln”) look consistent.
- Scale (minor third): 13 · 15 · 16 · 18 · 22 · 27 · 34 · 42 px.
- Line height: 1.6 for Latin, 1.8 for Arabic body text, 1.45 for Arabic headings.
- Digits: Western digits in all three languages (`ar-SY-u-nu-latn`) so prices, areas and phone numbers never mix
  digit systems; `.num` sets tabular, isolated numbers. Input accepts Arabic-Indic and Persian digits as well.

## Spacing, shape, states

- Radii: 8 / 10 / 12 / 16 px; controls 10 px. Arched top only on media.
- Touch targets ≥ 44 × 44 px for every control, link outside running text, select and chip (checked by `e2e/targets.mjs` on 7 pages, ar + de, 390 px).
- Focus: 2 px brand ring with offset, visible in both themes. Motion respects `prefers-reduced-motion`.

## Markets, places, languages, currencies (kept separate)

| Concept | Where it lives | Notes |
|---|---|---|
| Interface language | `m24_locale` cookie + localStorage | Never changes listings or prices. Server renders the first HTML in it (no layout shift). |
| Market preference | localStorage `makaan24.market` | Syria, Germany or all. Never inferred from IP, phone or device language. Explicit link parameters win. |
| Property country | `countryCode` on the listing | |
| Place | `regionKey` / `cityKey` / `districtKey` (stable keys, `backend/src/places/places.data.ts`) | Names in ar/de/en; districts only inside their city, so same names do not mix. |
| Currency | listing's own currency | Germany: EUR. Syria: USD or SYP. Search never compares currencies and never swaps symbols. |

A shared search link contains only keys and numbers (`?country=SY&place=sy-damascus-mezzeh&purpose=SALE&currency=USD&maxPrice=80000`),
so it opens the same results in any language.

Adding a country: market entry in `backend/src/places/markets.ts` (+ `frontend/src/lib/market.ts`), places in
`places.data.ts`, `CountryCode` enum value + migration, legal fields, tests. Keep `enabled: false` until all of it is tested.

## Discovery (batch 3)

| Feature | How it stays honest |
|---|---|
| Map search | Opt-in (`?view=map`, Leaflet loaded on demand). Markers: rounded own position, else district centre, else city centre (`places.centres.ts`); never an address. The list below always shows the same results as text. "Search this area" adds a removable `bbox` filter, applied identically to list and map by the API. |
| Comparison | Up to 3 listings, kept on the device. Each price in its own currency; with mixed currencies a note says nothing is ranked across them. |
| Price history | Only changes recorded after first publication (`PriceChange`), exactly as edited. Hidden when there are none. |
| Advertiser numbers | Aggregated counts for own/agency listings (views per day, saves, new conversations). Nobody is identified. |
| Alerts | Mail links open the saved filters; "stop alerts" is a signed per-search link that acts only after a click (plus RFC 8058 one-click header). |
| Data saver | Footer switch (default from the browser's Save-Data). Cards and gallery use 480 px copies, gallery loads further photos on request, map stays opt-in. Image copies (480/960 px) are generated once per photo by the API. |

## Performance (lab, same conditions before/after)

Returning Arabic-speaking visitor, 390×844 phone, CPU 4× slower, 150 ms RTT, 1.6 Mbit/s, cold cache, median of 3
(`e2e/perf.mjs`).

| Page | Before FCP / LCP / CLS | After FCP / LCP / CLS | Transfer before → after |
|---|---|---|---|
| Home | 560 ms / 2400 ms / 0.193 | 596 ms / 2456 ms / 0.000 | 439 → 434 KB |
| Search | 540 ms / 2464 ms / 0.015 | 568 ms / 2724 ms / 0.001 | 439 → 449 KB |
| Detail | 608 ms / 608 ms / 0.388 | 636 ms / 636 ms / 0.013 | 402 → 446 KB |

After batch 3 (same settings, median of 5): home 640 / 2560 / 0.002 (444 KB), search 584 / 2924 / 0.000 (461 KB),
detail 752 / 752 / 0.013 (464 KB).

Final (server-rendered first results, fonts by unicode-range, no duplicate count request; same settings, median of 5):

| Page | FCP | LCP | CLS | Transfer | Requests |
|---|---|---|---|---|---|
| Home | 712 ms | **804 ms** (was 2400) | 0.002 | 418 KB | 35 |
| Search | 648 ms | **1100 ms** (was 2464) | 0.001 | 434 KB | 38 |
| Detail | 744 ms | 744 ms | 0.013 | 433 KB | 42 |

What changed: the web server sends the first results (home: latest listings + cities) with the HTML, so photos no
longer wait for ~2 s of JavaScript; the saved market is a cookie too, so the server redirects `/search/` to it instead
of the browser showing "all" first. The static app build keeps loading in the browser (starts the request as soon as
the page code loads). Font subsets now load only when the text needs them (the per-subset fontsource files had no
`unicode-range`, so every page downloaded Latin and Latin-Extended faces). Save and compare buttons stay disabled
until the page is interactive instead of ignoring early taps.

Layout shift is essentially gone. Pages are now rendered per request (strict CSP nonce), which costs a few ms of FCP.
Not measured: real devices, real Syrian/European networks.
