#!/usr/bin/env bash
# Encrypted backup of the Makaan24 database and uploaded photos.
#
#   AGE_RECIPIENTS_FILE=/etc/makaan24/backup.pub scripts/backup.sh
#
# Encryption uses `age` with a PUBLIC key only: the server can create backups but cannot read them.
# Keep the private key (identity) offline, e.g. in a password manager + printed copy.
#   age-keygen -o backup-identity.txt   # on your own computer; put the "public key" line into backup.pub
#
# Modes:
#   default        docker compose stack (services db + api from docker-compose.yml)
#   DATABASE_URL=… direct pg_dump (and UPLOAD_DIR=… for photos), e.g. for local tests
# Retention: files older than BACKUP_KEEP_DAYS (default 14) in BACKUP_DIR are deleted (only makaan24-* files).
set -euo pipefail

BACKUP_DIR=${BACKUP_DIR:-./backups}
KEEP_DAYS=${BACKUP_KEEP_DAYS:-14}
COMPOSE=${COMPOSE:-docker compose -f docker-compose.yml}
: "${AGE_RECIPIENTS_FILE:?set AGE_RECIPIENTS_FILE to the file with the age public key(s)}"
command -v age >/dev/null || { echo "age is not installed (https://age-encryption.org)"; exit 1; }

umask 077
mkdir -p "$BACKUP_DIR"
ts=$(date -u +%Y%m%dT%H%M%SZ)
db_out="$BACKUP_DIR/makaan24-db-$ts.dump.age"
up_out="$BACKUP_DIR/makaan24-uploads-$ts.tar.age"

echo "→ database"
if [ -n "${DATABASE_URL:-}" ]; then
  pg_dump --format=custom --no-owner --dbname="${DATABASE_URL%%\?*}" | age -R "$AGE_RECIPIENTS_FILE" -o "$db_out"
else
  $COMPOSE exec -T db pg_dump -U makaan24 --format=custom --no-owner makaan24 | age -R "$AGE_RECIPIENTS_FILE" -o "$db_out"
fi

echo "→ uploads"
if [ -n "${DATABASE_URL:-}" ]; then
  tar -C "${UPLOAD_DIR:?set UPLOAD_DIR in direct mode}" -cf - . | age -R "$AGE_RECIPIENTS_FILE" -o "$up_out"
else
  $COMPOSE exec -T api tar -C /app/uploads -cf - . | age -R "$AGE_RECIPIENTS_FILE" -o "$up_out"
fi

# Refuse to keep an empty/broken backup silently.
for f in "$db_out" "$up_out"; do [ -s "$f" ] || { echo "backup file $f is empty"; exit 1; }; done
(cd "$BACKUP_DIR" && sha256sum "$(basename "$db_out")" "$(basename "$up_out")" >> SHA256SUMS)

find "$BACKUP_DIR" -maxdepth 1 -type f -name 'makaan24-*' -mtime +"$KEEP_DAYS" -print -delete
echo "✓ backup written: $db_out, $up_out"
echo "  Copy BACKUP_DIR to a second location (other provider/region). A backup on the same server is not a backup."
