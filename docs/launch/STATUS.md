# Launch work – status

Branch: `launch/hardening` (based on `29d1ae2`). Release: API 1.2.0.

| Batch | Content | State |
|---|---|---|
| 0 – run reliability | Node 22 pinned (.nvmrc, engines, CI, Docker); `npm run dev:up`/`dev:down`; DB 127.0.0.1:55432 with kept volume; `prisma generate` works without `.env`; pg warning + Jest open handles fixed without forceExit; liveness/readiness probes | ✅ (Docker steps verified in CI / on the Mac) |
| 1 – security & privacy backend | argon2id, email verification, reset, change email/password, sessions + refresh rotation with reuse detection, HttpOnly cookie + CSRF header, TOTP 2FA mandatory for staff, audit log, minimal public responses, signed private media, upload hardening (EXIF removal, limits, quotas, orphan cleanup), rate limits, env validation; listing lifecycle + German mandatory fields; risk flags + human review; DSA reports/appeals; messages, favorites, saved searches, notifications, agencies, admin API, payments sandbox | ✅ 38 e2e + 16 unit tests |
| 2 – frontend | in-memory access token, secure storage in app, account security (2FA QR, sessions), listing lifecycle UI, Germany fields, messages, favorites, saved searches, notifications, admin panel, agency, reports/appeals | ✅ |
| 3 – compliance & launch | legal pages de/en/ar (Impressum from server config, privacy, terms, listing rules, accessibility, DSA, contact), placeholder gate, COMPLIANCE.md; SSR listing pages with canonical/JSON-LD/404, sitemap, robots (closed unless `SEO_INDEXING=true`), noindex for private pages; privacy-safe service worker; deep links; prod compose with Caddy (HSTS, CSP); dependency upgrades to 0 known vulns; CI; encrypted backup/restore scripts + test; load test; browser smoke + axe; docs | ✅ |

| 5 – "100 %" polish | energy data for offices/commercial (heat + electricity, § 87 GEG/GModG); conversations survive account deletion (author anonymised); strict nonce-based CSP (no `'unsafe-inline'` scripts); `/.well-known/security.txt` + security contact topic; offline weak-password check; browser smoke test in CI with Mailpit | ✅ 28 unit + 40 e2e + 19 browser steps |

| Design 1 – market-aware search | Markets (SY, DE) + multilingual gazetteer with stable place keys; shared links independent of language; Arabic/Western digits; currency rules (never compared or converted); new identity (arch mark, tokens, Plex Sans/Arabic, dark mode); new home/search/detail; scroll restore; server-rendered locale (CLS ≈ 0) | ✅ branch `design/market-ux` |
| Design 2 – listing & moderation | 5-step listing wizard with device drafts, offline auto-retry, photo order/retry, preview; international phone; WhatsApp only with consent; staff change others' listings only via moderation; agency owner-only delete; admin-only suspensions; independent appeal reviewer; reasoned decisions in audit log | ✅ |
| Design 3 – discovery & weak networks | opt-in map search (district centres, list as text alternative, map-area filter), comparison, recorded price history, advertiser numbers, alert mails that open the saved filters + signed stop link, image copies 480/960, data-saver mode, ≥ 44 px targets, static app build checked | ✅ 43 unit + 52 e2e; browser: journeys 12/12, batch2 4/4, batch3 7/7, smoke 19/19, targets, app-static 4/4 |

Open (needs humans): see LAUNCH-DECISION.md and the question list in the final summary.
