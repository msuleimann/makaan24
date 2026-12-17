#!/usr/bin/env bash
# Stops local API/web processes and the dev containers. Data in the database volume is KEPT.
set -uo pipefail
cd "$(dirname "$0")/.."
for port in 3000 3001; do
  pids="$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  [ -n "$pids" ] && kill $pids 2>/dev/null && echo "Stopped process on port $port"
done
docker compose -p makaan24 -f docker-compose.dev.yml stop
echo "Done. Your data is preserved (volume makaan24_dev-db)."
