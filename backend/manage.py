#!/usr/bin/env python
"""Django's command-line utility for administrative tasks."""
import os
import sys
from pathlib import Path


def _ensure_mysql_database_exists() -> None:
    """Create the configured MySQL database automatically if it does not exist yet."""
    if len(sys.argv) < 2 or sys.argv[1] not in {'migrate', 'makemigrations', 'runserver'}:
        return

    try:
        from dotenv import load_dotenv
        import pymysql
    except ImportError:
        return

    load_dotenv(Path(__file__).resolve().parent / '.env')

    if os.getenv('DB_ENGINE', 'mysql').lower() != 'mysql':
        return

    db_name = os.getenv('DB_NAME', 'vibe_circle').strip()
    if not db_name:
        return

    try:
        conn = pymysql.connect(
            host=os.getenv('DB_HOST', '127.0.0.1').strip(),
            port=int(os.getenv('DB_PORT', '3306')),
            user=os.getenv('DB_USER', 'root').strip(),
            password=os.getenv('DB_PASSWORD', ''),
            connect_timeout=5,
        )
        try:
            safe_db_name = db_name.replace('`', '``')
            with conn.cursor() as cursor:
                cursor.execute(
                    f'CREATE DATABASE IF NOT EXISTS `{safe_db_name}` '
                    'CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
                )
            conn.commit()
        finally:
            conn.close()
    except Exception:
        # Let Django's own database check report connection/credential errors clearly.
        return


def main():
    """Run administrative tasks."""
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    _ensure_mysql_database_exists()
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Couldn't import Django. Are you sure it's installed and "
            "available on your PYTHONPATH environment variable? Did you "
            "forget to activate a virtual environment?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
