# Backup & restore test – 2026-12-17

Setup: local PostgreSQL 16 (dev database `makaan24`, synthetic data only), local upload directory (7 files).
Key pair: fresh `age` X25519 key, created for the test and discarded afterwards.

| Step | Result |
|---|---|
| `scripts/backup.sh` (direct mode) | 2 files written, permissions 0600, header `age-encryption.org/v1` (contents not readable without the identity), SHA256SUMS appended |
| Duration | 0.11 s for 66 KB dump + 0.48 MB photos |
| `scripts/restore.sh` into new empty DB `makaan24_restore_test` | restored in < 1 s, 7/7 photos restored |
| Sanity check | users 13 = 13 in source, listings 8 = 8, migrations 3 applied |
| Safety check | second restore into the now non-empty DB refused: "Target database is not empty (24 tables). Refusing." |
| Cleanup | test database dropped, key files deleted |

Measured on this tiny data set: RTO ≈ minutes (dominated by human steps: get identity, create DB, switch app), RPO = backup interval (recommended: daily full + PostgreSQL WAL archiving or provider PITR for RPO ≤ 15 min, see BACKUP.md).
Not tested here: Docker compose mode (Docker unavailable in this sandbox), off-site copy, restore of a large database.
