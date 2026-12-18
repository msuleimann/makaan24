# Deployment

Production and staging run with `docker-compose.yml`: PostgreSQL, API (NestJS), web (Next.js server with server-rendered listing pages) and Caddy (HTTPS, security headers).

The full runbook is in [docs/launch/OPERATIONS.md](docs/launch/OPERATIONS.md):
first deployment, creating the first admin, backups ([BACKUP.md](docs/launch/BACKUP.md)), updates, rollback ([ROLLBACK.md](docs/launch/ROLLBACK.md)) and incidents ([INCIDENT.md](docs/launch/INCIDENT.md)).

Short version:

```bash
cp .env.production.example .env                    # DOMAIN, POSTGRES_PASSWORD, INTERNAL_API_KEY, SEO_INDEXING
cp backend/.env.example backend/.env.production     # APP_ENV=staging|production, secrets, SMTP, OPERATOR_*
docker compose up -d --build
curl -fsS https://$DOMAIN/api/health/ready
```

Before a **public** launch read [docs/launch/LAUNCH-DECISION.md](docs/launch/LAUNCH-DECISION.md). The API refuses `PUBLIC_LAUNCH=true` until the Impressum data (`OPERATOR_NAME`, `OPERATOR_ADDRESS`, `OPERATOR_EMAIL`) is set, and `npm run check:legal -- --strict` in `frontend/` fails while the legal texts still contain placeholders.
