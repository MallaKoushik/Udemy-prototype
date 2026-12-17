# Supabase Setup Guide — Folio LMS

This guide covers creating your Supabase project, configuring PostgreSQL connectivity for Django + Render, and setting up the 8 Supabase Storage buckets for persistent cloud media.

---

## 1. Create the Supabase Project

1. Sign in to [Supabase](https://supabase.com/dashboard) and click **New Project**.
2. Choose an organization, project name (e.g. `folio-lms-prod`), strong database password, and the region closest to your Render Web Service.
3. Wait for the project to finish provisioning.

---

## 2. Database Connection Configuration (PostgreSQL + Session Pooler)

Render Web Services run over IPv4 by default, whereas Supabase's direct connection (`db.<ref>.supabase.co:5432`) can require IPv6 or IPv4 add-on. Use the **Session Pooler** connection string for persistent Django/Gunicorn apps:

1. In Supabase Dashboard, open **Connect** (top bar) → **ORMs / Connection String**.
2. Select **Session Pooler** (Port `5432`, NOT Transaction Pooler port `6543`, unless setting `DB_CONN_MAX_AGE=0`):
   ```text
   postgresql://postgres.<project-ref>:<URL_ENCODED_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```
3. **Special Characters in Password:** If your password contains `@`, `#`, `:`, `/`, `?`, `%`, or spaces, URL-encode it before placing it in `DATABASE_URL` (for example `#` → `%23`, `@` → `%40`).
4. **SSL & Pooler Settings Applied Automatically by `lms_backend/settings.py`:**
   - `sslmode=require` (`ssl_require=True` when `DJANGO_DEBUG=False` or `supabase` is in `DATABASE_URL`).
   - `connect_timeout=10` (`DB_CONNECT_TIMEOUT`).
   - `CONN_MAX_AGE=60` (`DB_CONN_MAX_AGE`, automatically forced to `0` if Transaction Pooler port `6543` is detected).
   - `DISABLE_SERVER_SIDE_CURSORS=True` (`DB_DISABLE_SERVER_SIDE_CURSORS`) for PgBouncer/Supavisor safety.
   - In production (`DJANGO_DEBUG=False`), Django **refuses to start** if `DATABASE_URL` is missing (never silently falling back to SQLite).

---

## 3. Storage Bucket Architecture & Permissions

Create these **8 buckets** under **Storage → Buckets** (or let `migrate_media_to_supabase` create them automatically via `SUPABASE_SERVICE_ROLE_KEY`):

| Bucket Name | Visibility | Purpose |
|---|---|---|
| `course-thumbnails` | **Public** | Marketplace & catalog course thumbnails |
| `course-previews` | **Public** | Free preview promo videos on public course pages |
| `platform-assets` | **Public** | Company logo and public homepage branding assets |
| `course-videos` | **Private** | Paid lesson videos (accessed only via short-lived signed URLs after enrollment verification) |
| `course-resources` | **Private** | Downloadable course PDFs and practice files |
| `assignment-submissions` | **Private** | Learner assignment uploads |
| `profile-images` | **Private** | Learner & admin profile avatars |
| `certificates` | **Private** | Issued certificate files |

### CORS & Storage Security
1. **Never expose `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` in frontend (`VITE_*`) variables.** All bucket uploads/deletes/signing happen on Django (`backend/services/storage.py`).
2. **Direct Large-Video Uploads:** Admins upload large course videos directly from the browser using time-limited signed upload URLs minted by `POST /api/admin/media/direct-upload-init/` (avoiding Render memory bottlenecks). Supabase Free plan allows up to `50 MB` per file (`SUPABASE_MAX_UPLOAD_MB=50`); Pro plans support larger file limits once configured in Supabase Storage settings.
3. **Bucket CORS:** Supabase Storage allows browser `PUT` uploads to signed URLs by default; if restricting origins in Supabase, allow your Vercel domain (`https://<your-app>.vercel.app`).
4. **Supabase Data API / RLS Security:** Because all database queries execute through Django REST Framework (never directly from browser Supabase JS SDK), disable unneeded Data API access or keep **Row Level Security (RLS)** enabled with **no public `anon` policies** on `public.*` tables in Supabase so the public PostgREST Data API cannot read/write Django tables directly.

---

## 4. Environment Variables Summary

Configure these in **Render → Environment** (never commit real values):

```env
DJANGO_SECRET_KEY=<strong-random-50-char-secret>
DJANGO_DEBUG=False
DJANGO_ALLOWED_HOSTS=.onrender.com
DJANGO_CORS_ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app
DJANGO_CSRF_TRUSTED_ORIGINS=https://<your-vercel-app>.vercel.app
DATABASE_URL=<supabase-session-pooler-uri>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<supabase-service-role-key>
STORAGE_PROVIDER=supabase
PAYMENT_GATEWAY_PROVIDER=simulated
TASK_QUEUE_PROVIDER=local_sync
LMS_DEMO_MODE=False
```

---

## 5. Verification

1. Apply migrations locally against Supabase PostgreSQL (see [DATABASE_MIGRATION.md](DATABASE_MIGRATION.md)):
   ```bash
   cd backend
   python manage.py migrate
   ```
2. Start backend and inspect `/api/health/`:
   ```json
   {
     "status": "ok",
     "database": { "engine": "postgresql", "status": "connected" },
     "storage": { "status": "ok", "provider": "supabase", "buckets": 8 },
     "payment_gateway": "simulated",
     "demo_mode": false
   }
   ```
