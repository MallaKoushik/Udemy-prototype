# SQLite to Supabase PostgreSQL & Media Migration Guide

This guide documents the safe, repeatable procedure for migrating existing Folio LMS records (`44` courses, `27` users with password hashes, `54` orders, enrollments, progress, quizzes, certificates, reviews, support tickets, settings) and local media files (`backend/media/`) into Supabase without losing or overwriting data.

---

## 1. Pre-Flight Safety Rules

- **Original SQLite stays intact:** Never delete `backend/db.sqlite3` or `backend/media/` until full verification in Supabase completes.
- **No silent overwrites:** `import_lms_snapshot` refuses to run on a non-empty PostgreSQL database unless `--force` is passed explicitly.
- **Recovery backup:** A pre-migration copy was already created at `backend/backups/db.sqlite3.pre-supabase.bak`.

---

## 2. Step 1 — Export Existing SQLite Snapshot

From `backend/` (with `DATABASE_URL` unset so Django reads local `db.sqlite3`):

```bash
cd backend
.venv/Scripts/python.exe manage.py export_lms_snapshot
```

This creates:
- `backend/backups/lms_snapshot.json` (serialized Django JSON fixture with natural foreign keys)
- `backend/backups/lms_snapshot.manifest.json` (exact source record counts across all 35 tables)

---

## 3. Step 2 — Apply Schema & Import Snapshot to Supabase PostgreSQL

Set `DATABASE_URL` in your shell to your Supabase **Session Pooler** URI (with URL-encoded password):

```powershell
# PowerShell (temporary session env var — do not commit)
$env:DATABASE_URL = "postgresql://postgres.<ref>:<encoded_pw>@aws-0-<region>.pooler.supabase.com:5432/postgres"
$env:DJANGO_DEBUG = "True"  # or set a production DJANGO_SECRET_KEY if False
```

Run migrations and safe import:

```bash
cd backend
.venv/Scripts/python.exe manage.py import_lms_snapshot
```

What `import_lms_snapshot` automatically does:
1. Verifies destination `connection.vendor == "postgresql"`.
2. Checks destination `User` & `Course` counts are `0` (prevents duplicate imports).
3. Runs `python manage.py migrate`.
4. Loads `lms_snapshot.json` inside a single database transaction.
5. Executes `sqlsequencereset` across `users`, `core`, `courses`, `assessments`, `commerce` so PostgreSQL primary-key sequences align with imported IDs.
6. Verifies destination counts match `lms_snapshot.manifest.json`.

---

## 4. Step 3 — Dry-Run & Live Media Migration to Supabase Storage

First run a **non-destructive dry run** to verify every local file and target bucket:

```bash
.venv/Scripts/python.exe manage.py migrate_media_to_supabase --dry-run
```

Then set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (still keeping `DATABASE_URL` pointing to Supabase PostgreSQL) and run the live transfer:

```powershell
$env:SUPABASE_URL = "https://<project-ref>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "<your-service-role-key>"
.venv/Scripts/python.exe manage.py migrate_media_to_supabase
```

What `migrate_media_to_supabase` does:
- Ensures all 8 buckets (`course-thumbnails`, `course-previews`, `platform-assets` public; `course-videos`, `course-resources`, `assignment-submissions`, `profile-images`, `certificates` private) exist.
- Uploads every referenced image, video, and PDF from `backend/media/` to its corresponding bucket.
- Updates `Course`, `Lesson`, `CourseResource`, `MediaAsset`, `User`, `PlatformSettings`, and `AssignmentSubmission` URLs atomically to persistent public URLs or `supabase://` private references.
- Skips already-migrated URLs (idempotent re-runs) and leaves all local `backend/media/` files untouched.
- Prints a final report of migrated, skipped, and failed files.

---

## 5. Step 4 — Post-Migration Verification

1. Verify `GET /api/health/` returns `database.engine: "postgresql"` and `storage.provider: "supabase"`.
2. Sign in with a migrated Learner account and Super Admin account to confirm password hashes migrated intact.
3. Open a course with paid lessons, confirm preview video loads publicly, confirm enrolled player streams paid video via signed URL, and confirm `verify-certificate` / PDF downloads work.

---

## 6. Rollback Procedure

If anything fails during migration or verification:
1. **Database Rollback:**
   - Local development remains completely unaffected because `backend/db.sqlite3` and `backend/backups/db.sqlite3.pre-supabase.bak` are never modified.
   - To reset an incomplete Supabase staging import, clear the Supabase `public` schema tables (or drop & recreate the schema in Supabase SQL Editor) before re-running `import_lms_snapshot`.
2. **Media Rollback:**
   - All local files in `backend/media/` remain untouched. Switching `STORAGE_PROVIDER=local` restores local media serving immediately for local verification.
   - Because `migrate_media_to_supabase` runs DB URL updates inside `transaction.atomic()`, any unhandled DB exception rolls back all DB URL changes cleanly.
