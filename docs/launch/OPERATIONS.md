# Operations runbook

## Environments

| Environment | Purpose | Config | Indexing | Data |
|---|---|---|---|---|
| local dev | development on the Mac | `npm run dev:up` (Docker DB on 127.0.0.1:55432, Mailpit on :8025) | – | synthetic (`--demo`) |
| CI | every push | GitHub Actions, throw-away Postgres | – | test only (`*_test` DB enforced) |
| staging | limited trial with invited testers | `APP_ENV=staging`, `docker-compose.yml`, optional basic auth (`STAGING_BASIC_AUTH`), banner "Testumgebung" | `SEO_INDEXING=false` (robots: disallow all) | real testers, no imported customer data |
| production | public | `APP_ENV=production`, `PUBLIC_LAUNCH=true` only after legal sign-off | `SEO_INDEXING=true` | real |

## First deployment (staging)

1. Server in the EU (e.g. 2 vCPU / 4 GB, Ubuntu 24.04, Docker), firewall: only 22 (your IP), 80, 443.
2. DNS: `staging.<domain>` A/AAAA → server.
3. `git clone`, then `cp .env.production.example .env` and fill `DOMAIN`, `POSTGRES_PASSWORD` (`openssl rand -hex 24`).
4. `cp backend/.env.example backend/.env.production` and set: `APP_ENV=staging`, `JWT_SECRET`, `MFA_ENCRYPTION_KEY`, `MEDIA_SIGNING_KEY` (each `openssl rand -hex 32`), `SMTP_URL` + `MAIL_FROM` of the mail provider, `COOKIE_SECURE=true`, `LISTING_REVIEW=all` for the trial.
5. `docker compose up -d --build` → `curl https://staging.<domain>/api/health/ready`.
6. Create the first admin (no default passwords):
   `docker compose exec api node dist/cli/create-admin.js --email you@… --name "…"` → open the printed one-time link, set password, enable 2FA (mandatory for staff).
7. Backups: install `age`, put the public key in `/etc/makaan24/backup.pub`, cron:
   `15 3 * * * cd /srv/makaan24 && AGE_RECIPIENTS_FILE=/etc/makaan24/backup.pub BACKUP_DIR=/srv/backups scripts/backup.sh && rclone copy /srv/backups remote:makaan24-backups`
8. Monitoring (minimum): external uptime check on `/api/health/ready` and `/` every minute with alert to email/phone; disk usage alert at 80 %; `docker compose logs` retention (Docker `json-file` with `max-size`).

## Daily / weekly

- Daily: admin dashboard → open reports, review queue, appeals (DSA: act "without undue delay").
- Weekly: `docker compose pull && docker compose up -d --build` after CI is green; check `npm audit` in CI; look at disk and backup sizes.
- Monthly: restore test into a fresh database (`scripts/restore.sh`), record result in `evidence/`.
- Yearly (if Art. 15 DSA applies): transparency report from `/admin` → Transparenz.

## Health endpoints

| Endpoint | Meaning |
|---|---|
| `/api/health/live` | process alive (no dependencies) – for restarts |
| `/api/health/ready` (= `/api/health`) | DB reachable, all migrations applied, upload dir writable – for load balancer / uptime |

## Updating

```
git pull && docker compose up -d --build     # migrations run automatically at API start (prisma migrate deploy)
curl -fsS https://<domain>/api/health/ready
```
Database migrations are forward-only; take a backup before every release (`scripts/backup.sh`). See ROLLBACK.md.

## Local development on the Mac

```
npm run dev:up      # starts DB (port 55432, container makaan24-db-1) + Mailpit, migrations, seed, API + web
npm run dev:down    # stops apps and containers, keeps the data volume
```
Tests: `cd backend && npm test && npm run test:e2e` (uses `TEST_DATABASE_URL`, database must end with `_test`).
Browser smoke test: see TEST-EVIDENCE.md.
