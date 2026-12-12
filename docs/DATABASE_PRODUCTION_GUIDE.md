# Database Production Guide (MySQL / MariaDB)

## 1. Production Connection Settings (`backend/config/settings.py`)
- `DB_ENGINE=mysql`, `DB_CONN_MAX_AGE=60`, `CONN_HEALTH_CHECKS=True`
- `charset=utf8mb4`, `init_command="SET sql_mode='STRICT_TRANS_TABLES'"`

## 2. Database & Least-Privilege User Creation
```sql
CREATE DATABASE vibe_circle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'vibe_app'@'%' IDENTIFIED BY 'STRONG_RANDOM_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, ALTER, REFERENCES ON vibe_circle.* TO 'vibe_app'@'%';
FLUSH PRIVILEGES;
```

## 3. Migration & Health Check Commands
```bash
python manage.py migrate --check
python manage.py migrate --noinput
curl -fsS https://api.example.com/api/v1/health/
```

## 4. Slow-Query Monitoring
Enable in MariaDB/MySQL `my.cnf`:
```ini
slow_query_log = 1
long_query_time = 1.0
log_queries_not_using_indexes = 1
```
All social tables have composite indexes documented in `docs/DATABASE_SCHEMA.md`.
