# Deployment

The production stack runs with Docker Compose on any Linux server (e.g. Hetzner, DigitalOcean, IONOS; 2 GB RAM is enough to start):

- `db` — PostgreSQL 16 (data in a Docker volume)
- `api` — NestJS API; applies database migrations and amenities automatically on start
- `web` — static web app served by Caddy, which also proxies `/api` and `/uploads` and obtains a free HTTPS certificate

## 1. Server & domain

1. Rent a server with Ubuntu 24.04 and install Docker: `curl -fsSL https://get.docker.com | sh`
2. Point your domain's DNS **A record** (and AAAA if available) to the server IP.
3. Open ports 80 and 443 in the firewall.

## 2. Configure

```bash
git clone https://github.com/msuleimann/makaan24.git && cd makaan24
cp .env.example .env
nano .env
```

| Variable | Example | Notes |
|---|---|---|
| `DOMAIN` | `makaan24.com` | Without `https://` |
| `POSTGRES_PASSWORD` | `openssl rand -hex 24` | Never reuse |
| `JWT_SECRET` | `openssl rand -hex 32` | ≥ 32 characters, keep secret |
| `DEFAULT_LOCALE` | `ar` | `ar`, `de` or `en` |

## 3. Start

```bash
docker compose up -d --build
docker compose logs -f api      # wait for "Makaan24 API listening on port 3001"
curl https://$DOMAIN/api/health
```

## Updates

```bash
git pull && docker compose up -d --build
```

## Backups (important)

Back up the database **and** the uploaded photos regularly, e.g. daily via cron:

```bash
docker compose exec -T db pg_dump -U makaan24 makaan24 | gzip > backup-$(date +%F).sql.gz
docker run --rm -v makaan24_uploads:/u -v "$PWD":/b alpine tar czf /b/uploads-$(date +%F).tgz -C /u .
```

Store backups on a different machine or storage provider.

## Before going live (checklist)

- [ ] Fill in the **Impressum** and review the **privacy policy** in `frontend/src/app/legal/page.tsx` and the texts in `frontend/src/i18n/*.ts` (legally required in Germany).
- [ ] Strong `JWT_SECRET` and `POSTGRES_PASSWORD` set; `.env` is never committed.
- [ ] Automatic backups configured and a restore tested once.
- [ ] Swagger is disabled in production by default (`ENABLE_SWAGGER=false`).
- [ ] For the mobile app, build it with `NEXT_PUBLIC_API_URL=https://<your-domain>/api` (see MOBILE_APP.md).
