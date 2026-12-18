#!/usr/bin/env bash
# Restores an encrypted Makaan24 backup into an EMPTY database (and optionally an upload directory).
#
#   scripts/restore.sh <db.dump.age> <identity-file> <target DATABASE_URL> [uploads.tar.age] [target upload dir]
#
# Safety: refuses to write into a database that already contains tables, unless RESTORE_INTO_NONEMPTY=yes.
# Restore into a fresh database first, check it, then switch the application over (see docs/launch/BACKUP.md).
set -euo pipefail

dump=${1:?db backup file}; identity=${2:?age identity file}; target=${3:?target DATABASE_URL}
uploads=${4:-}; upload_dir=${5:-}
target=${target%%\?*}

tables=$(psql "$target" -tAc "select count(*) from information_schema.tables where table_schema='public'")
if [ "$tables" != "0" ] && [ "${RESTORE_INTO_NONEMPTY:-}" != "yes" ]; then
  echo "Target database is not empty ($tables tables). Refusing. Use a fresh database."; exit 1
fi

start=$(date +%s)
age -d -i "$identity" "$dump" | pg_restore --no-owner --exit-on-error --dbname="$target"
echo "✓ database restored in $(( $(date +%s) - start ))s"

if [ -n "$uploads" ]; then
  : "${upload_dir:?target upload dir required when restoring uploads}"
  mkdir -p "$upload_dir"
  [ -z "$(ls -A "$upload_dir")" ] || { echo "Upload dir $upload_dir is not empty. Refusing."; exit 1; }
  age -d -i "$identity" "$uploads" | tar -C "$upload_dir" -xf -
  echo "✓ uploads restored to $upload_dir ($(find "$upload_dir" -type f | wc -l) files)"
fi

echo "→ sanity check"
psql "$target" -tAc "select 'users='||count(*) from \"User\"; " 
psql "$target" -tAc "select 'listings='||count(*) from \"Property\"; "
psql "$target" -tAc "select 'migrations='||count(*) from \"_prisma_migrations\" where finished_at is not null; "
