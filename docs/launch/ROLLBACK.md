# Rollback

Releases are git tags/commits; images are built from them.

1. **Before every release**: `scripts/backup.sh` (database + photos), note the current commit (`git rev-parse HEAD`).
2. **App-only problem** (no new migration in the release):
   `git checkout <previous-commit> && docker compose up -d --build api web` → check `/api/health/ready`.
3. **Release contained a migration**: migrations are forward-only and the old code may not understand the new schema.
   - Preferred: fix forward (small patch release).
   - If impossible: stop `api`, restore the pre-release backup into a fresh database (BACKUP.md), point `DATABASE_URL` to it, deploy the previous commit. Data written after the backup is lost → announce to users.
4. **Mobile app**: store releases cannot be rolled back; keep the API backwards compatible for at least one app version (the API never removes fields without a deprecation period).
5. Record the rollback in `docs/launch/evidence/` with reason and timeline.
