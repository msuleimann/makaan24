# External dependencies and fallbacks

What Makaan24 needs from outside, what happens when it is missing, and what is still open before a public launch.
Nothing here claims availability in a country where it was not tested.

| Dependency | Used for | Configuration | When it is unavailable | Before public launch |
|---|---|---|---|---|
| PostgreSQL 16 | all data | `DATABASE_URL` | API does not start (health check fails) | managed DB with backups (see launch/BACKUP.md) |
| SMTP server | verification, reset, alerts, moderation mails | `SMTP_URL`, `MAIL_FROM` | mail is logged as failed; sign-up cannot be completed | contracted provider, SPF/DKIM/DMARC, bounce handling |
| Map tiles (OpenStreetMap by default) | optional map on search and detail pages | `NEXT_PUBLIC_MAP_TILE_URL`; its origin is added to the CSP automatically | markers still show on a grey background; the list (text alternative) is unaffected; detail map is a separate opt-in | OSM's public tile servers are **not** for production traffic (usage policy). Use an own tile server or a contracted provider; check its availability from Syria. Not tested from Syrian networks. |
| OpenStreetMap embed (detail page) | approximate area of one listing | fixed in CSP `frame-src` | only shown after the visitor clicks "Show map" (IP is sent to OSM; notice shown) | same as above |
| Fonts (IBM Plex Sans / Arabic) | typography | bundled via `@fontsource` – **no** request to Google | n/a (served from own origin) | – |
| Image storage | listing photos + 480/960 px copies | local disk (`UPLOAD_DIR`) | photos missing → cards and gallery show "no photo" instead of broken images | object storage or volume with backups |
| Payments provider | featured listings (switched off) | `PAYMENT_*` | feature hidden while disabled | contract, legal review |
| WhatsApp (wa.me links) | optional contact, only with the advertiser's consent | – | messaging inside Makaan24 always works | – |
| Capacitor / app stores | mobile apps | `capacitor.config.ts` | web/PWA works without them | developer accounts, store review, privacy labels |

Server rendering: the web server needs the API on the internal network (`INTERNAL_API_URL`, `INTERNAL_API_KEY`).
If the API answers slowly (> 2.5 s) or fails, home and search pages are sent without data and load in the browser.

Shared caches: the service worker caches only public pages and unsigned public photos; messages, admin, account,
alerts and draft-photo URLs are never cached and caches are cleared on logout (`frontend/public/sw.js`).
The static app build (`BUILD_TARGET=app`) has no server features: listing detail uses `/property/?id=`, the CSP is
the web build's only, and API calls go to `NEXT_PUBLIC_API_URL` (its CORS list must contain the app origin).
