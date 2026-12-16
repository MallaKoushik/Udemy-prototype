# Render Deployment Guide — folio. Enterprise LMS

This guide explains how to deploy the **React + Vite** frontend (Render Static Site) and **Django REST Framework + PostgreSQL** backend (Render Web Service) cleanly using either the included [render.yaml](render.yaml) Blueprint or manual Render service configuration.

---

## 1. Architecture Overview

| Service | Render Type | Root Directory | Purpose |
|---|---|---|---|
| `folio-lms-db` | Managed PostgreSQL | — | Primary relational database (`DATABASE_URL`) |
| `folio-lms-api` | Web Service (Python) | `backend` | DRF API, JWT auth, ReportLab PDFs, WhiteNoise static, `/api/health/` |
| `folio-lms-web` | Static Site | `frontend` | React + Vite SPA (`dist/`) with `/* -> /index.html` fallback rewrite |

- **Demo Mode Security:** In production, `LMS_DEMO_MODE=False` disables `/api/auth/demo-login/`, hides demo quick-login shortcuts, hides demo password-reset tokens, and keeps the Super Admin login clean.
- **Simulated Payments:** `PAYMENT_GATEWAY_PROVIDER=simulated` keeps checkout in clearly labelled demonstration mode until a live payment integration is approved.

---

## 2. Exact Render Service Settings

### A. Managed PostgreSQL (`folio-lms-db`)
- **Name:** `folio-lms-db`
- **Database Name:** `folio_lms`
- **Plan:** Select `Free` (for evaluation) or `Starter`/higher (recommended for persistent production uptime without expiry).

### B. Backend Web Service (`folio-lms-api`)
- **Runtime:** Python 3 (`PYTHON_VERSION=3.13.1`)
- **Root Directory:** `backend`
- **Build Command:** `bash build.sh` (runs `pip install -r requirements.txt`, `collectstatic`, `migrate`, and non-destructive `ensure_admin`)
- **Start Command:** `gunicorn lms_backend.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120`
- **Health Check Path:** `/api/health/`

#### Required Backend Environment Variables
| Key | Value / Notes |
|---|---|
| `DJANGO_SECRET_KEY` | Generate a strong random secret (auto-generated in `render.yaml`) |
| `DJANGO_DEBUG` | `False` |
| `LMS_DEMO_MODE` | `False` |
| `DATABASE_URL` | Linked from `folio-lms-db` (`Internal Database URL`) |
| `DJANGO_ALLOWED_HOSTS` | `.onrender.com` (plus custom domain if configured; `RENDER_EXTERNAL_HOSTNAME` is auto-added) |
| `DJANGO_CORS_ALLOWED_ORIGINS` | Exact Static Site URL, e.g. `https://folio-lms-web.onrender.com` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Exact Static Site URL, e.g. `https://folio-lms-web.onrender.com` |
| `DJANGO_SUPERUSER_EMAIL` | Initial production Super Admin email (used once by `ensure_admin` if not already present) |
| `DJANGO_SUPERUSER_PASSWORD` | Initial production Super Admin password (set in Render Dashboard, never committed) |
| `PAYMENT_GATEWAY_PROVIDER` | `simulated` |
| `TASK_QUEUE_PROVIDER` | `local_sync` |
| `STORAGE_PROVIDER` | `s3` (recommended) or `local` (only if attaching a Render Persistent Disk on Starter+) |
| `AWS_S3_PRESIGN_URLS` | `True` (issues short-lived signed URLs for enrolled videos/resources and free previews) |
| `AWS_S3_PRESIGN_EXPIRY` | `3600` (seconds) |
| `AWS_STORAGE_BUCKET_NAME` | Your S3 / Cloudflare R2 bucket name (when `STORAGE_PROVIDER=s3`) |
| `AWS_S3_REGION_NAME` | e.g. `us-east-1` or `auto` (for Cloudflare R2) |
| `AWS_S3_ENDPOINT_URL` | Optional (required for Cloudflare R2 / MinIO / S3-compatible providers) |
| `AWS_ACCESS_KEY_ID` | Object storage access key |
| `AWS_SECRET_ACCESS_KEY` | Object storage secret key |
| `CLOUDFRONT_DOMAIN` | Optional CDN domain for public media delivery |

### C. Frontend Static Site (`folio-lms-web`)
- **Root Directory:** `frontend`
- **Build Command:** `npm ci && npm run build`
- **Publish Directory:** `dist`
- **Redirect / Rewrite Rule:**
  - **Source:** `/*`
  - **Destination:** `/index.html`
  - **Action:** `Rewrite` (required for React Router deep links such as `/courses/:slug`, `/learner/my-learning`, `/admin/dashboard`)

#### Required Frontend Environment Variables
| Key | Value / Notes |
|---|---|
| `VITE_API_BASE_URL` | Complete HTTPS URL including `/api`, e.g. `https://folio-lms-api.onrender.com/api` (do not set a bare hostname) |
| `VITE_MEDIA_BASE_URL` | Optional; defaults to the `VITE_API_BASE_URL` origin |

---

## 3. Cloud Media Storage Options (Important)

Render Web Service containers use an **ephemeral filesystem**. Uploaded videos, images, and PDFs stored only on local disk are wiped on redeploy/restart unless you configure persistent storage:

1. **Recommended — S3 / Cloudflare R2 Object Storage (`STORAGE_PROVIDER=s3`):**
   - Already implemented via `S3CloudFrontStorageService` in `backend/services/storage.py` using `boto3`.
   - Set `STORAGE_PROVIDER=s3`, `AWS_STORAGE_BUCKET_NAME`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and optionally `AWS_S3_ENDPOINT_URL` (for R2) + `CLOUDFRONT_DOMAIN`.
   - Ensure your bucket has public-read policy (or CDN distribution) for `/media/*` assets and CORS `GET` allowed for `<video>` streaming.
2. **Alternative — Render Persistent Disk (`STORAGE_PROVIDER=local`):**
   - Attach a Render Persistent Disk to `folio-lms-api` mounted at `/var/data/media`.
   - Set `STORAGE_PROVIDER=local` and `LMS_MEDIA_ROOT=/var/data/media`.
   - Copy initial seeded demo assets (`backend/media/videos`, `thumbnails`, `resources`) into `/var/data/media` if desired.

---

## 4. Database Migration & Preserving Existing SQLite Data

Currently, local development uses `backend/db.sqlite3`. To migrate your **existing seeded courses, categories, learners, enrollments, orders, quizzes, and certificates** into Render PostgreSQL without data loss:

1. **Export data locally from SQLite (before deploy):**
   ```bash
   cd backend
   .venv/Scripts/python.exe manage.py dumpdata \
     --natural-foreign --natural-primary \
     --exclude contenttypes --exclude auth.permission --exclude sessions \
     --indent 2 -o lms_backup.json
   ```
2. **Verify migrations run cleanly on Render PostgreSQL:**
   - `./build.sh` runs `python manage.py migrate --noinput` automatically during deploy.
3. **Import your preserved data into Render PostgreSQL** (run once from local machine using Render's **External Database URL**, or inside Render Shell):
   ```bash
   # Temporarily set DATABASE_URL to your Render External Database URL
   python manage.py migrate --noinput
   python manage.py loaddata lms_backup.json
   ```
4. **Alternative — Fresh Database Initialization + Optional Demo Seed:**
   - On Render `free` Web Service plans (where interactive Shell is unavailable), migrations and `ensure_admin` run automatically inside `build.sh`.
   - Demo seeding is intentionally **not** executed during production deploys and refuses to run when `LMS_DEMO_MODE=False` unless `--allow-production` is passed explicitly:
   ```bash
   python manage.py migrate --noinput
   python manage.py seed_lms --allow-production
   ```
5. **Super Admin Account Creation (`ensure_admin` vs `createsuperuser`):**
   - **Recommended (works on Render Free & Paid plans):** Set `DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD` in the Render Dashboard for `folio-lms-api`. `bash build.sh` runs `python manage.py ensure_admin`, which creates the `SUPER_ADMIN` user **only if it does not exist** (never overwriting existing accounts or passwords).
   - **If using Render Shell (Starter plan or higher):**
   ```bash
   python manage.py createsuperuser
   python manage.py shell -c "from users.models import User; u = User.objects.filter(is_superuser=True).order_by('-id').first(); u.role = 'SUPER_ADMIN'; u.save(update_fields=['role']); print('Promoted:', u.email)"
   ```

---

## 5. Render Plan Considerations (`free` vs `starter`)

- **Render `free` Plan Limits:**
  - `folio-lms-db` (`free` PostgreSQL) expires after **30 days** unless upgraded.
  - `folio-lms-api` (`free` Web Service) spins down after 15 minutes of inactivity, has 512 MB RAM, has **no interactive Shell**, and has **no Persistent Disk support** (so `STORAGE_PROVIDER=s3` is required for persistent uploaded media).
- **Recommended for Ongoing Production:** Upgrade `folio-lms-db` and `folio-lms-api` to paid `starter` plans (approved by you before provisioning) for zero expiry, zero cold-start spin-down, interactive Shell access, and optional Persistent Disk support.

---

## 6. Step-by-Step Deployment via Blueprint (`render.yaml`)

1. Push the repository to GitHub/GitLab (verify `.env` and `backend/db.sqlite3` are ignored via `.gitignore`).
2. In the Render Dashboard, click **New + → Blueprint** and connect your repository.
3. Render detects `render.yaml` and creates `folio-lms-db`, `folio-lms-api`, and `folio-lms-web`.
4. Fill in the prompt values for `STORAGE_PROVIDER` / S3 keys (or switch `STORAGE_PROVIDER=local` + attach a Persistent Disk).
5. Confirm `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS` on `folio-lms-api` match the actual assigned `https://<frontend-name>.onrender.com` URL.
6. Wait for the first deploy to finish, then verify:
   - Health check returns `200 OK`: `GET https://<backend-host>/api/health/` -> `{"status": "ok", "database": "postgresql", ...}`
   - Frontend loads Marketplace, Catalog, Course Details, Sign In (`/login` shows no demo quick-login buttons when `LMS_DEMO_MODE=False`), and deep-link reloads do not 404.
