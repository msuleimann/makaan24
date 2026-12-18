# Makaan24 — مكان24

Real-estate listings for Syria and Germany: one codebase for the website, an installable PWA and Android/iOS apps. The interface is in Arabic (right-to-left), German and English.

I built it to solve a concrete problem: people of the Syrian diaspora search for homes in two very different markets, often from abroad, on slow connections, and in a language that may not match the country of the property. Makaan24 keeps those four things apart — where you are, where the property is, which language you read and which currency it is priced in.

[العربية](README.ar.md) · [Deployment](DEPLOYMENT.md) · [Mobile app](MOBILE_APP.md) · [Design system](docs/design/DESIGN-SYSTEM.md) · [Test evidence](docs/launch/TEST-EVIDENCE.md)

![Makaan24: German home page on desktop and Arabic search results on a phone](docs/design/screens/overview.jpg)

## What it does

**Search**
- Search by country, city and district with stable place keys (`sy-damascus-mezzeh`), so a shared link opens the same results in any language
- Filters for sale/rent, type, price, rooms and area; Arabic and Western digits are both accepted
- Prices stay in the listing's currency (SYP, USD, EUR) and are never converted or mixed
- Optional map view: markers show the district or city, never the exact address
- Compare up to three listings, save searches, and get e-mail alerts with a one-click unsubscribe link

**Listings**
- Five-step listing form that saves drafts on the device and submits once the connection is back
- Photo upload: resized in the browser, re-encoded to WebP on the server with EXIF/GPS removed, smaller variants for slow networks
- Price history recorded on every change after publication
- Statistics for advertisers: views per day and how often a listing was saved

**Trust and moderation**
- Review queue with context for moderators: listings with identical text from other accounts, account age, earlier rejections
- Moderators cannot edit other people's listings; every decision needs a written reason and is stored in an audit log
- Reporting and appeal flow along the lines of the EU Digital Services Act; only admins can ban accounts
- Verified-agency badge with the verification date

**Accounts and security**
- E-mail verification, password reset, sessions that can be revoked
- Two-factor authentication (TOTP), mandatory for staff
- Rate limiting per visitor, also for requests that the web server makes on the visitor's behalf

**Performance**
- Home and search pages are rendered on the server, so the first results arrive with the HTML
- Data-saver mode loads smaller images
- Measured on a throttled phone profile (4× CPU, 1.6 Mbit/s, 150 ms latency): largest content shown after about 0.8 s on the home page and 1.1 s on search

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 15 (server rendering for the web, static export for the app), React 19, TypeScript, Tailwind CSS, Leaflet |
| Mobile | Capacitor 8 (Android, iOS), PWA with offline shell |
| Backend | NestJS 11, Prisma 7, PostgreSQL 16 |
| Images | sharp (WebP, EXIF removal, size variants) |
| Ops | Docker, Docker Compose, Caddy (automatic HTTPS), encrypted backups |
| Tests | Jest and Supertest against a real PostgreSQL database, Playwright browser journeys |
| CI | GitHub Actions: tests, builds, secret scan (gitleaks), image scan (Trivy), Compose smoke and upgrade test |

## Project structure

```
backend/    NestJS API: auth, listings, places, moderation, alerts, media, Prisma schema and migrations, tests
frontend/   Next.js app: pages, components, translations (ar/de/en), PWA files, Capacitor android/ and ios/
docs/       design system, screenshots, launch documentation (security, compliance, operations, backups)
deploy/     Caddy configuration
scripts/    development, backup and restore scripts
```

## Run locally

Requirements: Node.js 22 (`nvm use`) and Docker.

```bash
npm run dev:up     # PostgreSQL (127.0.0.1:55432), Mailpit (http://localhost:8025), migrations, seed, API and web
npm run dev:down   # stop everything, keep the database
```

- Web: http://localhost:3000
- API: http://localhost:3001/api, with Swagger docs at `/api/docs` in development
- Demo listings: `cd backend && npm run db:seed:demo`
- First admin: `cd backend && npm run admin:create -- --email you@example.org --name "Your Name"`, then open the one-time link, set a password and enable 2FA

## Tests

```bash
cd backend
npm test                 # unit tests
npm run test:e2e         # API tests against TEST_DATABASE_URL (the database name must end in _test)

cd ../frontend
npm run type-check && npm run lint && npm run build && npm run build:app
node e2e/smoke.mjs       # browser journeys, see docs/launch/TEST-EVIDENCE.md
```

## Status

The code is complete and tested; the platform is not publicly launched yet. Launch needs real operator details for the legal notice (Impressum), an e-mail provider, a map tile provider and a legal review. The checklist is in [`docs/launch/`](docs/launch/).

## License

MIT — see [LICENSE](LICENSE).
