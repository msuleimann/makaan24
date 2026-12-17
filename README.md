# Makaan24 — مكان24

**Full-stack real-estate platform** for buying, renting and listing property in Syria and Germany — available as a **website, installable PWA and Android/iOS app** from one codebase. Trilingual: **Arabic (RTL), German, English**.

[العربية](README.ar.md) · [Deployment](DEPLOYMENT.md) · [Mobile app](MOBILE_APP.md)

## Features

- Search with filters (sale/rent, type, city, price, bedrooms, currency), sorting and pagination
- Listing detail pages with swipeable photo gallery, amenities and direct contact (call, WhatsApp, email, share)
- Accounts with JWT authentication; create, edit, delete listings; mark as sold/rented
- **Photo upload** (up to 15 per listing): client-side downscaling, server-side re-encoding to WebP with EXIF/GPS removal, cover selection and ordering
- Arabic/German/English UI with automatic language detection and right-to-left layout
- Dark mode, mobile bottom navigation, offline app shell (service worker)
- Native Android & iOS apps via Capacitor (status bar, splash screen, Android back button)

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 14 (static export), React 18, TypeScript, Tailwind CSS |
| Mobile | Capacitor 8 (Android, iOS), PWA |
| Backend | NestJS 10, Prisma 7 (driver adapter `pg`), PostgreSQL 16 |
| Security | JWT, bcrypt, Helmet, rate limiting, strict DTO validation, CORS allow-list, ownership checks |
| Images | Multer (memory) + sharp |
| Ops | Docker, Docker Compose, Caddy (automatic HTTPS) |
| Tests | Jest, Supertest (end-to-end against PostgreSQL) |

## Project structure

```
backend/    NestJS API (auth, properties, image storage, Prisma schema & migrations, tests)
frontend/   Next.js app (pages, components, i18n), PWA files, Capacitor android/ and ios/ projects
docker-compose.yml       production stack (db + api + web with HTTPS)
docker-compose.dev.yml   local PostgreSQL for development
```

## Run locally

Requirements: Node.js 22 (`nvm use`), Docker Desktop.

```bash
npm run dev:up     # DB (127.0.0.1:55432) + Mailpit (http://localhost:8025), migrations, seed, API + web
npm run dev:down   # stop everything, keep the database
```

Web: http://localhost:3000 · API: http://localhost:3001/api (Swagger at /api/docs in development).
Demo data: `cd backend && npm run db:seed:demo` (development only, prints a generated demo password).
First admin: `cd backend && npm run admin:create -- --email you@example.org --name "Your Name"` → open the one-time link, set a password, enable 2FA.

## Tests

```bash
cd backend
npm test                 # unit tests
npm run test:e2e         # API integration tests on TEST_DATABASE_URL (database name must end with _test)
cd ../frontend
npm run type-check && npm run lint && npm run build && npm run build:app
node e2e/smoke.mjs       # browser smoke test, see docs/launch/TEST-EVIDENCE.md
```

## Launch documentation

Everything about the launch – status, security, compliance (DSGVO, DDG, TDDDG, DSA, GEG/GModG, WoVermRG, BFSG …), operations, backups, incidents, rollback, costs and the go/no-go decision – is in [`docs/launch/`](docs/launch/).

## API overview

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | – | Create account / log in (returns JWT) |
| GET / PATCH | `/api/auth/profile` | ✓ | Current user / update name & phone |
| GET | `/api/properties` | – | Search (`q, purpose, type, city, currency, minPrice, maxPrice, bedrooms, sort, page, limit`) |
| GET | `/api/properties/:id` | optional | Listing details |
| GET | `/api/properties/mine` | ✓ | Own listings |
| POST / PATCH / DELETE | `/api/properties[/:id]` | ✓ owner | Create / update / delete |
| POST | `/api/properties/:id/images` | ✓ owner | Upload photos (`multipart/form-data`, field `images`) |
| PATCH | `/api/properties/:id/images/order` | ✓ owner | Reorder photos (first = cover) |
| DELETE | `/api/properties/:id/images/:imageId` | ✓ owner | Remove photo |
| GET | `/api/properties/features` · `/stats` · `/api/health` | – | Amenities, city stats, health |

## License

MIT — see [LICENSE](LICENSE).
