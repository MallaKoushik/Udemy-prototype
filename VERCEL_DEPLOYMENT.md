# Vercel Frontend Deployment Guide — Folio LMS

The React + TypeScript + Vite frontend deploys to **Vercel** while communicating exclusively with the Django REST Framework backend on Render (`VITE_API_BASE_URL`). No database credentials or Supabase service-role keys are ever exposed to Vercel.

---

## 1. Pre-Configured Files

- [frontend/vercel.json](frontend/vercel.json) — Configures Vite build settings and React Router SPA fallback (`/(.*) -> /index.html`).
- [frontend/.env.example](frontend/.env.example) — Documents required `VITE_API_BASE_URL`.
- [frontend/src/lib/api.ts](frontend/src/lib/api.ts) — Reads `import.meta.env.VITE_API_BASE_URL` and resolves API endpoints, certificate PDF links, and media URLs cleanly across separate origins.

---

## 2. Vercel Project Settings

1. Push the repository to GitHub (`git status` clean, no `.env` files committed).
2. In the [Vercel Dashboard](https://vercel.com/), click **Add New… → Project** and import your GitHub repository.
3. Configure **Project Settings**:
   - **Framework Preset:** `Vite`
   - **Root Directory:** `frontend`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add **Environment Variables** in Vercel:
   | Name | Value |
   |---|---|
   | `VITE_API_BASE_URL` | `https://<your-render-backend>.onrender.com/api` |
   > Always provide the complete `https://.../api` URL (never a bare hostname and never a localhost address).
5. Click **Deploy**.

---

## 3. Cross-Origin Alignment with Render Backend

After Vercel assigns your domain (e.g. `https://folio-lms.vercel.app`), update these environment variables on your **Render Backend (`folio-lms-api`)**:
- `DJANGO_CORS_ALLOWED_ORIGINS=https://folio-lms.vercel.app`
- `DJANGO_CSRF_TRUSTED_ORIGINS=https://folio-lms.vercel.app`

---

## 4. Post-Deployment Verification

1. Open `https://<your-vercel-app>.vercel.app/` and confirm courses and thumbnails load from Render + Supabase.
2. Refresh directly on nested React Router paths such as `/courses/complete-python-programming-bootcamp`, `/learner/my-learning`, and `/admin/login` to confirm `vercel.json` SPA rewrites prevent `404` errors.
3. Verify `/login` does **not** display demo quick-login shortcuts when `LMS_DEMO_MODE=False` on the backend.
4. Inspect browser DevTools Network & Bundle: confirm zero `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, or `DJANGO_SECRET_KEY` references exist in frontend builds.
