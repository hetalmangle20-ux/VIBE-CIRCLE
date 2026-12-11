# Database Backup and Recovery Strategy

## 1. Schedule & Retention
- **Daily Full Backup:** `02:00 UTC` via `mysqldump --single-transaction --routines --triggers`, retained 14 days.
- **Weekly Archive:** Sunday `03:00 UTC`, retained 12 weeks in encrypted off-site object storage (never inside `backend/media/` or public buckets).

## 2. Safe Backup & Restore Commands
```bash
# Backup (compressed, non-blocking InnoDB snapshot)
mysqldump -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASSWORD" \
  --single-transaction --quick --lock-tables=false "$DB_NAME" | gzip > "vibe_circle_$(date +%F).sql.gz"

# Restore to a staging/recovery database for verification
gunzip -c vibe_circle_2026-12-12.sql.gz | mysql -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASSWORD" vibe_circle_restore
```

## 3. Verification
- Test restore monthly into an isolated staging database and run `python manage.py migrate --check` + `GET /api/v1/health/`.
