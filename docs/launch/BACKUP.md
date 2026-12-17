# Backup & restore

- **What**: PostgreSQL (custom-format `pg_dump`) + uploaded photos (tar). Secrets are not in the backup; keep `.env` files in a password manager.
- **How**: `scripts/backup.sh` encrypts with `age` to a public key; the server cannot decrypt. Private key (identity) offline – two copies (password manager + paper/USB in a safe place).
- **Where**: local `BACKUP_DIR` **and** an off-site copy (other provider or region, e.g. object storage with versioning + object lock). A backup only on the same server does not count.
- **When**: daily at 03:15 UTC; retention 14 days local (`BACKUP_KEEP_DAYS`), 30–90 days off-site (align with privacy text).
- **Targets**: RPO 24 h with daily dumps (≤ 15 min if the hosting provider offers managed Postgres with PITR – recommended for production); RTO ≤ 2 h.

## Restore (tested 2026-12-17, see `evidence/backup-restore.md`)

```
createdb makaan24_restore          # fresh, empty database – never restore over production directly
scripts/restore.sh backups/makaan24-db-<ts>.dump.age ~/backup-identity.txt \
  postgresql://user:pass@host:5432/makaan24_restore backups/makaan24-uploads-<ts>.tar.age /srv/restore/uploads
```
Check the printed counts, then point `DATABASE_URL` and the uploads volume at the restored copy and restart the API.
The script refuses non-empty targets (`RESTORE_INTO_NONEMPTY=yes` only if you really know why).

## Deletion requests vs. backups
Deleted accounts disappear from backups when those backups expire (max. retention). Do not restore deleted personal data into production; if a restore is unavoidable, re-apply deletions logged in the audit log (`privacy.account_deleted`).
