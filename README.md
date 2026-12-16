# VertexLearn — Enterprise LMS Prototype (Udemy-Inspired)

A high-fidelity, fully interactive enterprise Learning Management System prototype built with **React + TypeScript + Vite + Tailwind CSS** and **Django + Django REST Framework**, featuring three connected experiences:

1. **Public Course Marketplace** (`/`, `/courses`, `/courses/:slug`, `/cart`, `/checkout`, `/verify-certificate`)
2. **Learner Portal & Video Course Player** (`/learner/*`, `/learn/:slug`)
3. **Super Admin Portal** (`/admin/*`)

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Framer Motion, Recharts, React Hook Form, Zod, TanStack Query, React Router v6
- **Backend:** Python 3.13, Django 5, Django REST Framework, SimpleJWT, ReportLab (PDF Certificates, Receipts & Study Guides), SQLite default (PostgreSQL-ready via `PG_*` env vars)
- **Service Layer Abstractions (`backend/services/`):**
  - `payment_gateway.py`: `SimulatedPaymentGateway` with drop-in `RazorpayGatewayAdapter` interface
  - `storage.py`: `LocalMediaStorageService` with drop-in `S3CloudFrontStorageService` interface
  - `task_queue.py`: `LocalSyncTaskQueue` with drop-in `CeleryRedisTaskQueue` interface

---

## Quick Start Installation

### 1. Backend Setup (Django + DRF)

```powershell
cd "d:\LMS PROTOTYPE\backend"
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_lms
.\.venv\Scripts\python.exe manage.py runserver 8000
```

> **PostgreSQL Configuration (Optional):** Set `PG_DB`, `PG_USER`, `PG_PASSWORD`, `PG_HOST`, and `PG_PORT` environment variables in `backend/.env` to switch from local SQLite to PostgreSQL without code changes.

### 2. Frontend Setup (React + Vite)

```powershell
cd "d:\LMS PROTOTYPE\frontend"
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api` and `/media` automatically to `http://127.0.0.1:8000`.

---

## Demo Credentials (Development Only)

Quick-login buttons are available on `/login` and `/admin/login` when `LMS_DEMO_MODE=True` (disabled when `LMS_DEMO_MODE=False` in production).

| Role | Email | Password | Portal |
|---|---|---|---|
| **Super Admin** | `admin@vertexlearn.demo` | `Admin@1234` | `/admin/dashboard` |
| **Demo Learner** | `learner@vertexlearn.demo` | `Learner@1234` | `/learner/dashboard` |

### Active Demo Coupons
- `WELCOME20` — 20% off any course
- `PRO50` — 50% off orders $30+
- `ENTERPRISE30` — $30 off orders $45+
- `PYTHON100` — 25% off
- `FREEDEMO` — 100% off for instant free demo checkout

### Pre-Seeded Certificate Verification ID
- `CERT-VL-2026-DEMO0001` — Verifiable on `/verify-certificate`

---

## Demonstration Workflows

1. **Course Creation & Publishing:** Log in as Super Admin → **Create Course** (8-step wizard) → Add sections/lessons → Upload/select video → Set price → **Publish** → Immediately visible on `/` and `/courses`.
2. **Course Purchasing:** Register or log in as Learner → Browse `/courses` → Open Course Details → **Add to Cart** → Apply coupon `WELCOME20` → **Simulated Checkout** (UPI/Card/Net Banking, test Success/Failed/Pending scenarios) → Instant enrollment in **My Learning** + PDF Receipt download.
3. **Interactive Learning Player:** **My Learning** → **Continue Learning** → Play local WebM video with speed/seek/resume controls → Save timestamped notes → Complete lessons → Progress bar updates live.
4. **Assessments:** Open **Assessments** → Start timed quiz → Answer MCQ/True-False questions → Submit → Automatic scoring + detailed explanations + attempt history.
5. **Certificates:** Complete required lessons + pass graded quiz → Certificate auto-issues → Download PDF → Verify publicly at `/verify-certificate`.
6. **Refunds:** Learner **Purchase History** → **Request Refund** → Super Admin **Refunds** → **Approve Refund** → Simulated refund ref created, enrollment access revoked, learner notified.
7. **Support Helpdesk:** Learner **Support** → Create Ticket → Super Admin **Support Tickets** → Reply & Resolve → Learner notified.
8. **Reports & Analytics:** Super Admin **Dashboard** / **Reports** → Filter by date or course → Inspect Recharts visualizations → **Download CSV Report**.

---

## Running Automated Tests

```powershell
# Backend workflow suite
cd "d:\LMS PROTOTYPE\backend"
.\.venv\Scripts\pytest.exe -v

# Frontend TypeScript & production build
cd "d:\LMS PROTOTYPE\frontend"
npm run build
```
