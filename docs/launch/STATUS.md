# Makaan24 – Launch status

Branch: `launch/hardening` · Last update: 2026-12-17 (batch 1 of 5)

## Done (with evidence)
- Batch 0 – run reliability: Node pinned (`.nvmrc` 22, engines), `prisma generate` works without DATABASE_URL (reproduced and fixed), dev DB port configurable (default 55432) with preserved volume, `npm run dev:up` / `dev:down`, Mailpit for local mail, test-DB guard (`TEST_DATABASE_URL`, name must end in `_test`).
- Batch 1 – security & privacy backend: see evidence/e2e-batch1.txt (38 e2e + 16 unit tests passing, no pg deprecation warning, no open handles, no forceExit).

## In progress
- Batch 2/3: web & app frontend for all new features, legal pages, SEO, accessibility.

## Blockers (external)
- Legal operator identity (Impressum) – needs the real operator data.
- Docker image build & Compose test – not possible in the cloud workspace (no Docker daemon); planned on the developer Mac.
- WebKit/Firefox browser tests – only Chromium available in the workspace.

## Next step
Frontend rework (auth with cookies/secure storage, listing lifecycle, Germany fields, admin panel, messages, reports, legal pages).
