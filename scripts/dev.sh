#!/usr/bin/env bash
# One command for local development on macOS/Linux:  npm run dev:up
# Checks Node, Docker and ports, starts PostgreSQL + Mailpit, applies migrations and runs API + web.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
PROJECT=makaan24
COMPOSE=(docker compose -p "$PROJECT" -f docker-compose.dev.yml)
export DEV_DB_PORT="${DEV_DB_PORT:-55432}"

say()  { printf '\033[1;34m▸ %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

# 1. Node version from .nvmrc
want="$(cat .nvmrc)"
if [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  # shellcheck disable=SC1091
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"; nvm use >/dev/null || nvm install
fi
have="$(node -v 2>/dev/null | sed 's/^v//; s/\..*//')" || true
[ "$have" = "$want" ] || fail "Node $want is required (found: ${have:-none}). Install it with: nvm install $want"

# 2. Docker
docker info >/dev/null 2>&1 || fail "Docker is not running. Start Docker Desktop and try again."

# 3. Ports
for port in 3000 3001; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    fail "Port $port is already in use. Stop that process or run: npm run dev:down"
  fi
done

# 4. Env files (never overwritten if they exist)
if [ ! -f backend/.env ]; then
  say "Creating backend/.env for development"
  sed -e "s#^DATABASE_URL=.*#DATABASE_URL=\"postgresql://makaan:makaan@127.0.0.1:${DEV_DB_PORT}/makaan24?schema=public\"#" \
      -e "s#^JWT_SECRET=.*#JWT_SECRET=\"$(openssl rand -hex 32)\"#" backend/.env.example > backend/.env
fi
[ -f frontend/.env.local ] || cp frontend/.env.example frontend/.env.local

# 5. Database + mail catcher
say "Starting PostgreSQL (port $DEV_DB_PORT) and Mailpit"
"${COMPOSE[@]}" up -d db mail
for i in $(seq 1 40); do
  "${COMPOSE[@]}" exec -T db pg_isready -U makaan -d makaan24 >/dev/null 2>&1 && break
  [ "$i" = 40 ] && fail "PostgreSQL did not become ready"
  sleep 1
done
# Older volumes were created before the test database existed: add it (never touches other databases).
if ! "${COMPOSE[@]}" exec -T db psql -U makaan -d makaan24 -tAc "select 1 from pg_database where datname='makaan24_test'" | grep -q 1; then
  "${COMPOSE[@]}" exec -T db psql -U makaan -d makaan24 -qc "CREATE DATABASE makaan24_test" && say "Created test database makaan24_test"
fi

# 6. Dependencies, migrations, reference data
# Reinstall when package-lock.json changed since the last install (e.g. after pulling dependency updates).
for app in backend frontend; do
  want=$(shasum -a 256 "$app/package-lock.json" 2>/dev/null || sha256sum "$app/package-lock.json")
  have=$(cat "$app/node_modules/.makaan24-lock" 2>/dev/null || true)
  if [ ! -d "$app/node_modules" ] || [ "${want%% *}" != "$have" ]; then
    say "Installing $app dependencies"
    (cd "$app" && npm ci) && echo "${want%% *}" > "$app/node_modules/.makaan24-lock"
  fi
done
say "Applying database migrations"
(cd backend && npx prisma generate >/dev/null && npx prisma migrate deploy && npm run build >/dev/null && node dist/seed.js)

# 7. Run both apps
say "API: http://localhost:3001/api   Web: http://localhost:3000   Mail: http://localhost:8025"
say "Stop with Ctrl+C (database keeps running) or: npm run dev:down"
exec npx --yes concurrently@9.1.2 -k -n api,web -c blue,green \
  "npm --prefix backend run start:dev" \
  "npm --prefix frontend run dev"
