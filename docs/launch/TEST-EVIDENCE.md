# Test evidence (2026-12-17)

Environment: Linux sandbox, Node 22.23, PostgreSQL 16 (local), Chromium (Playwright 1.63). Docker was **not** available here, so the container steps run in CI (`.github/workflows/ci.yml`) and on the Mac.

| Check | Result | File |
|---|---|---|
| Backend unit tests (jest) | 28/28 passed | `evidence/backend-tests.txt` |
| Backend integration/e2e tests on a real `_test` database | 40/40 passed, `--detectOpenHandles` clean, no pg deprecation warning, no `forceExit` | `evidence/backend-tests.txt` |
| Backend type check + ESLint | clean | CI |
| Frontend type check + ESLint | clean | CI |
| Frontend builds | web (SSR, standalone) ✅, app (static export) ✅ | CI |
| Browser smoke test (Chromium; desktop de, mobile ar Pixel 7, mobile en iPhone 13 viewport) | 19/19 passed: register → mail → verify → login → create German rental with energy data → photo upload → submit to review → unpublished listing returns 404 → SSR listing with canonical + JSON-LD → anonymous DSA report with tracking code → RTL without horizontal scroll → strict nonce CSP with zero CSP violations | `evidence/browser-smoke.txt`, `evidence/screenshots/` |
| Accessibility (axe-core 4.10, WCAG 2.0/2.1/2.2 A+AA rules) | 0 serious/critical violations on home, privacy page, listing form, search, public listing, mobile ar home | `evidence/browser-smoke.txt` |
| Dependency audit (`npm audit --omit=dev`) | backend 0, frontend 0 known vulnerabilities (after upgrading Nest 10→11.2.14, Next 14→15.5.31, React 19.2.9, nodemailer 10.6.7, sharp 0.35.6, postcss override) | – |
| Secret scan | pattern scan of tracked files + full git history: nothing found; gitleaks runs in CI | – |
| Load test | see `evidence/load-test.md` | |
| Backup + restore | see `evidence/backup-restore.md` | |
| Data-preserving migration on existing dev data | 6 listings mapped (AVAILABLE→PUBLISHED…), drift check empty | batch 1 notes in STATUS.md |

## Not verified here (and why)

- Docker image builds, Compose from scratch, upgrade test, Trivy → no Docker daemon in this sandbox; automated in CI job `containers`; run `npm run dev:up` on the Mac.
- Android/iOS builds → no Android SDK/Xcode here; `npx cap sync` + store builds on the Mac (MOBILE_APP.md).
- Firefox/WebKit → only Chromium available here.
- The browser smoke test also runs in CI (job `browser`, Mailpit as mail catcher).
- Screen-reader test (VoiceOver/TalkBack) → manual, pending.
- Real email deliverability → needs a mail provider.

## How to rerun the browser smoke test

```
# terminal 1: API with a local SMTP catcher (Mailpit from docker-compose.dev.yml, or any SMTP sink writing JSON lines)
npm run dev:up
# terminal 2 (reads the verification mail from Mailpit)
cd frontend && npm i --no-save playwright@1.63.0 && npx playwright install chromium
BASE=http://localhost:3000 MAILPIT=http://localhost:8025 node e2e/smoke.mjs
```
The test only creates synthetic `@e2e.local` accounts and refuses production domains.
