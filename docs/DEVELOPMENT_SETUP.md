# Development Setup

## Prerequisites
- Python 3.12+ (tested on Python 3.14.6)
- MySQL 8.0+
- Node.js 20+ (for `frontend/`)

## Backend Setup

1. Create and activate the virtual environment:
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   ```
2. Install dependencies:
   ```powershell
   python -m pip install -r requirements.txt
   ```
3. Configure environment variables:
   Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`) and `DJANGO_SECRET_KEY`.
4. Create the MySQL database:
   ```sql
   CREATE DATABASE vibe_circle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
5. Run system checks and migrations:
   ```powershell
   python manage.py check
   python manage.py migrate
   ```
6. Start the development server:
   ```powershell
   python manage.py runserver
   ```
   - Health check: `http://127.0.0.1:8000/api/v1/health/`
   - Swagger UI: `http://127.0.0.1:8000/api/docs/`
   - ReDoc: `http://127.0.0.1:8000/api/redoc/`

## Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.
