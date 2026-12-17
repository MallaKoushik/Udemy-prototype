# Render Backend Deployment Guide — Folio LMS

This guide deploys the **Django + Gunicorn + WhiteNoise** backend as a Render Web Service connected to **Supabase PostgreSQL** (`DATABASE_URL`) and **Supabase Storage** (`STORAGE_PROVIDER=supabase`), serving the **Vercel** frontend cleanly.

---

## 1. Exact Render Web Service Settings (`folio-lms-api`)

Defined in [render.yaml](render.yaml) (no Render-managed PostgreSQL is created):

- **Service Type:** Web Service (`runtime: python`)
- **Root Directory:** `backend`
- **Build Command:** `bash build.sh`
  - Installs `requirements.txt` (`psycopg2-binary>=2.9.10` for Python `3.13.1`, `dj-database-url`, `gunicorn`, `whitenoise`)
  - Runs `python manage.py collectstatic --noinput`
  - Runs `python manage.py migrate --noinput`
  - Runs `python manage.py ensure_admin` (creates initial Super Admin only if not already present)
- **Start Command:**
  ```bash
  gunicorn lms_backend.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --threads 2 --timeout 120
  ```
- **Health Check Path:** `/api/health/`

---

## 2. Environment Variables (Render Dashboard → Environment)

Never commit real secrets. Copy keys from [backend/.env.example](backend/.env.example):

| Variable | Example / Notes |
|---|---|
| `PYTHON_VERSION` | `3.13.1` |
| `DJANGO_SECRET_KEY` | Strong 50+ char random string (`generateValue: true` in `render.yaml`) |
| `DJANGO_DEBUG` | `False` |
| `LMS_DEMO_MODE` | `False` (disables demo quick-login & demo token disclosure) |
| `DJANGO_ALLOWED_HOSTS` | `.onrender.com` (plus custom domain if used; `RENDER_EXTERNAL_HOSTNAME` is auto-added) |
| `DJANGO_CORS_ALLOWED_ORIGINS` | Your Vercel origin, e.g. `https://folio-lms.vercel.app` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Your Vercel origin, e.g. `https://folio-lms.vercel.app` |
| `DATABASE_URL` | Supabase PostgreSQL Session Pooler URI (URL-encode special characters in password) |
| `DB_CONNECT_TIMEOUT` | `10` |
| `DB_CONN_MAX_AGE` | `60` (`0` automatically if using port `6543` transaction pooler) |
| `DB_DISABLE_SERVER_SIDE_CURSORS` | `True` |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project `service_role` key (server-side only) |
| `STORAGE_PROVIDER` | `supabase` |
| `SUPABASE_SIGNED_URL_EXPIRY` | `3600` |
| `SUPABASE_MAX_UPLOAD_MB` | `50` |
| `PAYMENT_GATEWAY_PROVIDER` | `simulated` (keeps checkout in clearly labelled demo payment mode) |
| `TASK_QUEUE_PROVIDER` | `local_sync` |
| `DJANGO_SUPERUSER_EMAIL` | Production Super Admin email (optional non-destructive bootstrap) |
| `DJANGO_SUPERUSER_PASSWORD` | Strong Super Admin password (set in Render Dashboard only) |
| `DJANGO_SUPERUSER_NAME` | `Studio Admin` |

---

## 3. Production Security & Plan Behavior

- **No Silent SQLite Fallback:** When `DJANGO_DEBUG=False`, missing `DATABASE_URL` raises `ImproperlyConfigured` immediately on boot.
- **No Auto Demo Seeding:** `build.sh` never runs `seed_lms`, and `seed_lms` refuses to execute when `LMS_DEMO_MODE=False` unless `--allow-production` is passed manually.
- **Render Free Plan Compatibility:** `gunicorn --workers 1 --threads 2` fits inside Render Free's 512 MB RAM limit, and `ensure_admin` works without requiring interactive Shell access (which Render Free Web Services do not provide). Note that Free Web Services spin down after 15 minutes of inactivity.

---

## 4. Verification Checklist After Deploy

1. Visit `https://<your-render-backend>.onrender.com/api/health/`:
   - Expect HTTP `200` with `"database": {"engine": "postgresql", "status": "connected"}` and `"storage": {"status": "ok", "provider": "supabase"}`.
2. Confirm `POST /api/auth/demo-login/` returns HTTP `403`.
3. Sign in on Vercel `/admin/login` using your `DJANGO_SUPERUSER_EMAIL` / password, upload a test thumbnail/video, publish a course, and confirm it renders on Vercel Marketplace.
