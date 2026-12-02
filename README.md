# BAJAU PROJECTS DASHBOARD (v4.1 — Vercel + Supabase PostgreSQL)

Multi-year PMO Project Summary, Interactive Freeze-Pane Gantt Timeline, Time-Based PMO Handover History, and Executive Analytics Portal powered by **Vercel (`sin1` Singapore)** + **Supabase PostgreSQL (`ap-southeast-1`)**.

> 📘 **Baca Panduan Lengkap & Dokumentasi Produk:** [**PRODUCT_KNOWLEDGE.md**](./PRODUCT_KNOWLEDGE.md)  
> *(Berisi daftar fitur, panduan pengguna, aturan bisnis & warna status, diagram swimlane, arsitektur sistem, skema database, dan QnA.)*

## Architecture
- **Frontend**: `public/index.html` — Single-page executive dashboard (Grand Dashboard, Frozen Gantt, Projects Catalog with Progress % & Health, All Requests Ledger, PMO Performance, Admin Panel, CSV Export).
- **Vercel Functions**:
  - `api/rpc.js` — Same-origin JSON RPC proxy & Google OAuth audience verifier
  - `api/health.js` — Health check endpoint (`GET /api/health`)
- **Supabase Backend**:
  - `supabase/migrations/0001_init_bajau_pmo_schema.sql` — 7 PostgreSQL tables with RLS locked down (`app_users`, `app_sessions`, `projects`, `project_pmo_history`, `requests`, `app_configs`, `activity_logs`)
  - `supabase/functions/pmo-api/index.ts` — Edge Function handling PBKDF2-SHA256 auth, Google OAuth token verification, 15-minute sliding sessions, RBAC, CRUD, Time-Based PMO Handover, Health Engine, and JSON Migration Importer.

## Default Admin Login
- **Tab**: `Admin Login`
- **Username**: `administrator`
- **Password**: `Bajau123$` *(change anytime via Edit Profile)*

## Enabling 1-Click Google SSO (Optional — 3 Minutes)
1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Create an **OAuth 2.0 Client ID** → Application type: **Web application**.
3. Under **Authorized JavaScript origins**, add your Vercel URL (e.g. `https://bajau-projects-dashboard.vercel.app`).
4. Copy the **Client ID** (`xxxxx.apps.googleusercontent.com`).
5. In **Vercel Dashboard → Project Settings → Environment Variables**, add:
   - `GOOGLE_CLIENT_ID` = `<your-client-id>`
6. Redeploy — the official **Continue with Google** 1-click SSO button will automatically appear on the login screen!

## Environment Variables (Vercel)
See `.env.example`:
- `PMO_API_URL` — Supabase Edge Function URL
- `SUPABASE_PUBLISHABLE_KEY` — Supabase publishable API key
- `GOOGLE_CLIENT_ID` — *(optional)* Google OAuth 2.0 Web Client ID
