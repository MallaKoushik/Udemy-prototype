# Supabase + Vercel + Render Integration Report — Folio LMS

**Date:** 2026-12-17  
**Architecture:** React + Vite (**Vercel**) → Django REST Framework (**Render Web Service**) → **Supabase PostgreSQL** (`DATABASE_URL`) + **Supabase Storage** (`STORAGE_PROVIDER=supabase`)

---

## 1. Files Created

- **Supabase & Migration Commands:**
  - `backend/core/management/commands/export_lms_snapshot.py` — Exports all 35 LMS model tables + record count manifest (`backend/backups/lms_snapshot.json`, `.manifest.json`).
  - `backend/core/management/commands/import_lms_snapshot.py` — Batch-imports snapshot into PostgreSQL (`bulk_create`, `auto_now` preservation, M2M restoration, `sqlsequencereset`), blocks non-empty DB overwrites unless `--force` is passed, verifies all 35 table counts against manifest.
  - `backend/core/management/commands/migrate_media_to_supabase.py` — Ensures all 8 Supabase Storage buckets exist (`course-thumbnails`, `course-previews`, `platform-assets` public; `course-videos`, `course-resources`, `assignment-submissions`, `profile-images`, `certificates` private), uploads local media assets, updates DB references transactionally, and preserves local `backend/media/` files untouched.
  - `backend/core/management/commands/harden_supabase_rls.py` — Enables PostgreSQL Row Level Security across all 48 `public` schema tables and revokes direct `anon` / `authenticated` PostgREST Data API privileges on Django tables.
- **Database Recovery & Snapshot Artifacts (gitignored locally):**
  - `backend/backups/db.sqlite3.pre-supabase.bak` (`991,232` bytes)
  - `backend/backups/lms_snapshot.json` & `backend/backups/lms_snapshot.manifest.json`
- **Deployment & Env Files:**
  - `frontend/vercel.json` — Vercel Vite config + React Router SPA fallback rewrite.
  - `frontend/.env.example` — Frontend `VITE_API_BASE_URL` template.
  - `backend/.env.example` — Backend production & Supabase environment template.
- **Automated Regression Tests:**
  - `backend/tests/test_supabase_integration.py` — 6 integration tests covering `DATABASE_URL` special-character/pooler parsing, strict `DJANGO_DEBUG=False` DB enforcement, storage validation & limits, signed upload/download/delete, authorized `/api/media/refresh-url/` + `/api/health/` checks, and `migrate_media_to_supabase --dry-run`.
- **Documentation:**
  - `SUPABASE_SETUP.md`, `DATABASE_MIGRATION.md`, `VERCEL_DEPLOYMENT.md`, `RENDER_DEPLOYMENT.md`, `INTEGRATION_REPORT.md`

---

## 2. Files Modified

- `backend/lms_backend/settings.py` — Configured Supabase PostgreSQL (`DATABASE_URL` password percent-encoding normalization, `sslmode=require`, `DB_CONNECT_TIMEOUT=10`, Session/Transaction pooler `DISABLE_SERVER_SIDE_CURSORS=True` & `CONN_MAX_AGE` rules, strict `ImproperlyConfigured` failure when `DJANGO_DEBUG=False` and `DATABASE_URL` is absent) + Supabase Storage 8-bucket map.
- `backend/services/storage.py` — Implemented `SupabaseStorageService` (public/private buckets, extension/MIME/50MB validation, canonical `supabase://` refs, signed download URLs, signed direct upload URLs, bucket creation, health checks) while retaining `LocalMediaStorageService` and `S3CloudFrontStorageService`.
- `backend/core/views.py` & `backend/core/urls.py` — Updated `HealthCheckView` (`/api/health/` verifies live DB `SELECT 1` + live Supabase Storage bucket check), added `direct-upload-init` / `direct-upload-complete` actions on `MediaAssetViewSet`, added `RefreshSignedMediaUrlView` (`POST /api/media/refresh-url/`).
- `backend/core/serializers.py` & `backend/users/serializers.py` — Dynamically resolves signed `access_url` on `MediaAssetSerializer` and signed `avatar_url` on `UserSerializer` without overwriting canonical DB URLs.
- `backend/users/views.py` — Added storage validation and upstream error handling in `AvatarUploadView`.
- `frontend/src/lib/api.ts` — Added `uploadMediaAsset()` (direct signed upload to Supabase for large videos with backend multipart fallback) and `refreshSignedMediaUrl()`.
- `frontend/src/pages/learner/CoursePlayerPage.tsx` — Added `<video onError>` refresh flow via `/api/media/refresh-url/` for expired signed URLs.
- `frontend/src/pages/admin/AdminCoursesPages.tsx` — Wired `uploadMediaAsset()` and `access_url || file_url` previews.
- `render.yaml`, `.env.example`, `.gitignore` — Configured Render Web Service (`gunicorn ... --workers 1 --threads 2 --timeout 120`) for external Supabase `DATABASE_URL` + `STORAGE_PROVIDER=supabase`, and gitignored `.env*`, `db.sqlite3`, and `backend/backups/`.

---

## 3. Live Supabase Database & Schema Migration Results

- **PostgreSQL Engine & TLS:** Connected live to Supabase **PostgreSQL 17.12** via Session Pooler (`sslmode=require`, `connect_timeout=10`, `DISABLE_SERVER_SIDE_CURSORS=True`). *(Normalized unencoded password brackets in `backend/.env` before import.)*
- **Django Schema Migrations:** Applied all migrations (`admin`, `assessments`, `auth`, `commerce`, `contenttypes`, `core`, `courses`, `sessions`, `users`) cleanly -> `48` tables in `public`.
- **Supabase Security Hardening (`harden_supabase_rls`):** Enabled Row Level Security (`rowsecurity = true`) on **48 / 48** `public` tables and revoked direct table/sequence/function privileges from `anon` and `authenticated` PostgREST Data API roles.
- **Data Migration (`import_lms_snapshot`):**
  - Migrated **all 1,830 objects across all 35 application models** (`27` users preserving PBKDF2 password hashes & roles, `60` categories, `44` courses, `132` sections, `308` lessons, `63` enrollments, `54` orders/order items/payments, `88` quizzes, `176` questions, `484` options, `44` assignments, `16` certificates, `15` reviews, `2` support tickets, `1` solo platform settings, `10` audit logs).
  - Reset all PostgreSQL primary-key sequences (`courses_course_id_seq` >= `max(id)`), verified zero orphaned foreign keys across lessons and enrollments, and confirmed source manifest vs destination counts matched 100%.
  - Preserved original `backend/db.sqlite3` and `backend/backups/db.sqlite3.pre-supabase.bak` untouched.

---

## 4. Live Supabase Storage & Media Migration Results

- **8 Buckets Provisioned (`migrate_media_to_supabase`):**
  - **Public (3):** `course-thumbnails`, `course-previews`, `platform-assets`
  - **Private (5):** `course-videos`, `course-resources`, `assignment-submissions`, `profile-images`, `certificates`
- **Local Media Inspection:** `93` local asset files (`1.496 MB` total, largest file `0.338 MB`, well within Supabase's `50 MB` per-file upload limit).
- **Live Migration Result:**
  - `Files migrated: 97` (`4` `.webm` videos placed in both public `course-previews` and private `course-videos`, `44` `.svg` thumbnails in `course-thumbnails`, `45` `.pdf` study guides in `course-resources`)
  - `Database rows updated: 269`
  - `Failures: 0`
  - Original local files under `backend/media/` preserved intact.

---

## 5. Verification & Automated Test Results

| Verification Check | Outcome | Observed Evidence |
|---|---|---|
| **Health Check (`/api/health/`)** | **Passed (HTTP 200)** | `{"status": "ok", "database": {"engine": "postgresql", "status": "connected"}, "storage": {"status": "ok", "provider": "supabase", "buckets": 8}, "payment_gateway": "simulated", "demo_mode": false}` |
| **Public & Private Media Security** | **Passed** | Public thumbnail & preview video returned HTTP `200`; direct unauthenticated request to private `course-videos` returned `400/404` rejection; signed URL returned HTTP `200/206` (Range streaming); short-lived 2s signed URL rejected after expiry; `/api/media/refresh-url/` returned `403` for non-enrolled learners & `200` for enrolled learners |
| **Auth, Roles & Live Workflows** | **Passed** | Super Admin (`admin@vertexlearn.demo`) and Learner (`learner@vertexlearn.demo`) JWT logins verified against migrated hashes; `/api/auth/demo-login/` blocked (`403`) when `LMS_DEMO_MODE=False`; Learner blocked from `/api/admin/dashboard/` (`403`); Course create -> publish -> cart -> simulated checkout (`SIM-TXN-...`, `is_simulated: true`), assessments, ReportLab PDF certificate download, and admin KPIs (`40` published, `54` orders) verified and temporary verification rows cleaned up |
| **Server Restart Persistence** | **Passed** | Stopped Django process, started a fresh Django process against Supabase PostgreSQL, verified `/api/health/` (`200 OK`), re-authenticated Learner, and verified persisted enrollments (`4`) and migrated records remained intact |
| **Isolated Automated Test Suite (`pytest -v`)** | **Passed (`10/10`)** | Ran against isolated SQLite test DB so migrated Supabase DB was untouched: `4/4` end-to-end LMS workflow tests + `6/6` Supabase integration tests passed (`85.79s`) |
| **Frontend Production Build & Bundle Check** | **Passed** | `VITE_API_BASE_URL=https://folio-lms-api.onrender.com/api npm run build` succeeded (`2501` modules, `14.94s`); `dist/assets/*.js` verified free of `SUPABASE_SERVICE_ROLE*`, `DATABASE_URL`, `DJANGO_SECRET_KEY`, and `127.0.0.1:8000` |

---

## 6. Completed Integrations, Pending Items & Exact Deployment Steps

- **Completed:** Supabase PostgreSQL schema & 1,830-record data migration, RLS & Data API hardening (`48/48` tables), Supabase Storage 8-bucket setup & 97-file media migration, signed upload/download & URL refresh, Render Web Service config (`render.yaml`), Vercel SPA config (`frontend/vercel.json`), frontend production build, and live verification.
- **Pending Production Deployment Items (No Paid Services Provisioned / Not Auto-Deployed):**
  1. **GitHub Repository Push:** Ensure `backend/.env`, `backend/db.sqlite3`, and `backend/backups/` remain gitignored before pushing to GitHub.
  2. **Production Credentials & Exact Cross-Origin URLs:** Set `DJANGO_SECRET_KEY` (generated), `DJANGO_CORS_ALLOWED_ORIGINS`, `DJANGO_CSRF_TRUSTED_ORIGINS` (exact Vercel URL), `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `LMS_DEMO_MODE=False` on Render; set `VITE_API_BASE_URL=https://<render-service>.onrender.com/api` on Vercel.
  3. **Live Payment / SMTP (Future):** Payments remain intentionally `PAYMENT_GATEWAY_PROVIDER=simulated`; password-reset/verification emails remain token-based in DB until an SMTP provider is approved and configured.
- **Exact Deployment Sequence:**
  1. Initialize/commit & push repo to GitHub (excluding `.env`, `db.sqlite3`, `backups/`).
  2. Deploy `backend` on Render (`rootDir: backend`, `buildCommand: bash build.sh`, `startCommand: gunicorn lms_backend.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --threads 2 --timeout 120`, `healthCheckPath: /api/health/`).
  3. Deploy `frontend` on Vercel (`rootDir: frontend`, `Framework: Vite`, `Install: npm ci`, `Build: npm run build`, `Output: dist`, `VITE_API_BASE_URL=https://<render-backend>.onrender.com/api`).
  4. Update Render `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS` to your final Vercel `https://...` URL and verify `GET https://<render-backend>.onrender.com/api/health/`.
