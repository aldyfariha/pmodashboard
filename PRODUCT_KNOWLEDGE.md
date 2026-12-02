# 📘 Product Knowledge — BAJAU PROJECTS DASHBOARD

![Version](https://img.shields.io/badge/Version-v4.1-075e53?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Production%20Live-0b7d5e?style=for-the-badge)
![Region](https://img.shields.io/badge/Region-Singapore%20(sin1%20%2F%20ap--southeast--1)-185aa0?style=for-the-badge)
![Database](https://img.shields.io/badge/Database-Supabase%20PostgreSQL%2017-3ecf8e?style=for-the-badge)
![Hosting](https://img.shields.io/badge/Hosting-Vercel%20Serverless-102a34?style=for-the-badge)

> **Portal PMO Multi-Tahun** untuk memantau portofolio proyek, jadwal Gantt Chart interaktif, status & kesehatan (*Health*) setiap request secara otomatis, riwayat serah-terima PMO berbasis tanggal (*Time-Based Handover*), serta analitik performa tim — semuanya dalam satu dashboard web yang cepat dan rapi.

- 🌐 **Live Production URL:** https://bajau-projects-dashboard.vercel.app
- 🩺 **System Health Check:** https://bajau-projects-dashboard.vercel.app/api/health
- 💻 **GitHub Repository:** https://github.com/aldyfariha/pmodashboard
- 🗓️ **Terakhir Diperbarui:** 2 Desember 2026 (`v4.1`)

---

## 📑 Daftar Isi

1. [Tentang Aplikasi & Tujuan](#-1-tentang-aplikasi--tujuan)
2. [Peran Pengguna & Hak Akses (RBAC)](#-2-peran-pengguna--hak-akses-rbac)
3. [Fitur Utama & Panduan Menu](#-3-fitur-utama--panduan-menu)
4. [Aturan Bisnis, Status Warna & Formula Otomatis](#-4-aturan-bisnis-status-warna--formula-otomatis)
5. [Swimlane & Alur Kerja Operasional](#-5-swimlane--alur-kerja-operasional)
6. [Arsitektur Sistem & Skema Database](#-6-arsitektur-sistem--skema-database)
7. [QnA — Pertanyaan yang Sering Diajukan](#-7-qna--pertanyaan-yang-sering-diajukan)
8. [Riwayat Versi & Kebijakan Update Dokumen](#-8-riwayat-versi--kebijakan-update-dokumen)

---

## 🎯 1. Tentang Aplikasi & Tujuan

### Masalah yang Diselesaikan
Sebelumnya, pelacakan proyek dan request tersebar di berbagai file Excel/Spreadsheet per tahun dan per template proyek (QA, Implementation, Internal). Akibatnya:
- Sulit melihat **progress keseluruhan** dan **proyek mana yang butuh perhatian segera** lintas tahun (*cross-year carryover*).
- Perhitungan **On Track / At Risk / Overdue** rawan tidak konsisten jika dihitung manual.
- Saat terjadi pergantian PIC/PMO di tengah jalan, kredit performa request lama sering ikut berubah ke PMO baru.

### Solusi yang Diberikan
**BAJAU PROJECTS DASHBOARD** menyatukan seluruh siklus monitoring PMO ke dalam satu aplikasi web real-time berbasis PostgreSQL:
- 📊 **Satu Sumber Kebenaran (*Single Source of Truth*)** untuk seluruh proyek eksternal & internal lintas tahun (`2025`, `2026`, `2027`, dst.).
- ⚙️ **Mesin Kalkulasi Otomatis** untuk *Progress Stage*, *Health* (toleransi 5%), *Delivery Time*, *Quarter*, dan *Carryover* — konsisten di backend maupun tampilan live form.
- 🔄 **Time-Based PMO Handover** yang menjaga akurasi KPI historis saat proyek berpindah tangan.
- 🎨 **Visual Eksekutif & Color-Coded** sehingga manajemen, PM, maupun tim operasional dapat memindai status kritis dalam hitungan detik.

---

## 👥 2. Peran Pengguna & Hak Akses (RBAC)

Aplikasi menerapkan kontrol akses ketat berbasis peran (*Role-Based Access Control*). Hanya pengguna yang sudah didaftarkan oleh **Admin** yang dapat masuk ke sistem.

| Fitur / Aksi | 🛡️ Admin | 🧑‍💻 Project Admin | 📋 Project Manager | 👀 Guest |
|---|:---:|:---:|:---:|:---:|
| Lihat Grand Dashboard, Gantt, Projects, Requests, PMO Analytics | ✅ | ✅ | ✅ | ✅ |
| Filter Data, Sort, & Export CSV | ✅ | ✅ | ✅ | ✅ |
| Tambah / Edit / Archive / Hapus **Project** | ✅ | ✅ | ✅ | ❌ |
| Tambah / Edit / Hapus **Request** | ✅ | ✅ | ✅ | ❌ |
| Catat **PMO Handover History** | ✅ | ✅ | ✅ | ❌ |
| Dapat di-**Assign** sebagai Responsible PMO pada Project | ❌ | ✅ | ❌ | ❌ |
| Edit Profil & Password Sendiri | ✅ | ✅ | ✅ | ✅ |
| Kelola User, Import Data JSON, Recalculate All & Lihat Audit Log | ✅ | ❌ | ❌ | ❌ |

> [!IMPORTANT]
> **Aturan Assignment PMO:** Hanya pengguna berstatus **Active** dengan role **Project Admin** yang muncul pada pilihan *Responsible PMO* saat membuat proyek atau mencatat handover. **Project Manager** tetap dapat melihat dan mengedit proyek/request secara penuh, namun sengaja dikecualikan dari assignment PMO agar KPI operasional tim Project Admin tetap bersih.

---

## 🧩 3. Fitur Utama & Panduan Menu

### 🔍 A. Global Filter Bar & Dynamic Year Bar
Tersedia di bagian atas hampir semua halaman utama (*Grand Dashboard, Gantt, Projects Catalog, All Requests, PMO Performance*):
- **Live Search:** Mencari cepat berdasarkan judul request, ID, nomor Nodin, nama proyek, client, PMO, remarks, klasifikasi, atau platform.
- **Dynamic Year Switcher:** Tombol otomatis menampilkan `All` + 3 tahun terbaru (`2025`, `2026`, `2027`) dan dropdown `Older` jika ada tahun lebih lama.
- **Year Scope Mode:**
  - `Active in Year (incl. Carryovers)` — menampilkan semua request yang aktif di tahun tersebut termasuk yang melintas dari tahun sebelumnya.
  - `Origin Year Only` — hanya request yang dimulai pada tahun terpilih.
  - `Cross-Year Carryovers Only` — khusus request lintas tahun (`↪`).
- **Auto-Hide Proyek Kosong:** Jika filter tahun/status/search aktif, proyek yang memiliki **0 request** pada scope tersebut otomatis disembunyikan agar dashboard tetap bersih.
- **Main Filter & More Filters:** Filter utama mencakup *PMO*, *Health*, dan semua **10 Item Status**. Klik **More Filters** untuk filter lanjutan (*Quarter, Batch Month, Project, Client, Category, Template, Delivery Time, Progress Stage Auto, Platform, Test Type, Classification, Project Availability*).

---

### 📊 B. Grand Dashboard
Halaman ringkasan eksekutif untuk melihat kesehatan portofolio dalam sekali pandang:
- **6 Kartu KPI Utama:**
  1. `Projects in Scope` (pecahan External vs Internal)
  2. `Overall Progress` (rata-rata persentase penyelesaian + progress bar + rasio selesai)
  3. `Total Requests` (Done, Active, dan Carryover `↪`)
  4. `Needs Attention` (jumlah request aktif berstatus *At Risk* atau *Overdue*)
  5. `On-Time Delivery` (persentase ketepatan waktu dari item yang dievaluasi)
  6. `Total QA Test Cases` (akumulasi test case di scope filter)
- **3 Panel Analitik Visual:**
  - **Project Health Mix (Donut Chart):** Distribusi *On Track, At Risk, Overdue, Unassessed*.
  - **Quarterly Volume & Health Trend (Stacked Bar):** Tren jumlah & kesehatan request per kuartal.
  - **Exception Inbox:** Daftar cepat request aktif yang butuh eskalasi — klik langsung untuk membuka detailnya.
- **Grand Project Summary Scorecard:** Tabel ringkasan seluruh proyek lengkap dengan kolom **Progress %**, **Status Mix**, **On-Time %**, **Rollup Health**, dan pewarnaan baris sesuai kesehatan proyek.

---

### 📅 C. Interactive Gantt Timeline
Visualisasi jadwal lintas tahun bergaya *spreadsheet freeze-pane*:
- **Frozen Header & Left Pane:** Header tanggal di atas dan nama Project/Request di kiri tetap menempel (*sticky*) saat di-scroll ke kanan maupun ke bawah.
- **3 Mode Zoom:** `Month`, `Week`, dan `Day` (akhir pekan ditandai lembut).
- **Jump to Today:** Tombol sekali klik untuk melompat tepat ke garis merah **TODAY** (WIB).
- **Dual Bar (Plan vs Actual):** Bar tipis abu-abu menunjukkan jadwal rencana (*Plan*), sedangkan bar berwarna di bawahnya menunjukkan realisasi (*Actual*) sesuai warna Health (*Hijau = On Track, Oranye = At Risk, Merah = Overdue*).
- **Garis Batas Tahun (`¦ Year Line`):** Garis putus-putus ungu memudahkan membaca item *cross-year carryover*.

---

### 📁 D. Projects Catalog (Executive Project List)
Daftar master seluruh proyek dalam tampilan **Executive List** horizontal yang lapang dan tegas (dibedakan jelas dari tabel request):
- **Identitas Proyek yang Menonjol:** Nama proyek tampil tebal dan besar (`17.5px`), lengkap dengan ID, Client, Template badge, Status (`Open` / `On Hold` / `Archived`), Category, Service Type, Responsible PMO, Horizon tanggal, ringkasan request, serta **On-Time Delivery %**.
- **Angka Progress % Besar & Health:** Di sisi kanan setiap baris, persentase progress tampil besar (`26px`) disertai progress bar berwarna dan badge **Rollup Health**.
- **Sort Projects:** Urutkan proyek berdasarkan *Name (A→Z)*, *Health (Overdue First)*, *Progress (High→Low / Low→High)*, *Most Requests*, atau *Latest Horizon*.
- **3 Template Proyek Adaptif:**
  | Template | Cocok Untuk | Kolom Khusus |
  |---|---|---|
  | `QA_DELIVERY` | Proyek pengujian QA / RFS-RFI | NDE/E-Nodin, Promised Date, RFS/RFI Date, RFC/ITR Nodin, Features, Test Cases (TC), Platform, Test Type |
  | `IMPLEMENTATION` | Implementasi sistem / Control Items | Classification (*Assessment, Development, Testing, Deployment, Provisioning, Hardening, Support Maintenance*) |
  | `INTERNAL_PRODUCT` | Produk internal / R&D | Milestone Link (URL) |

---

### 📝 E. Project Detail & All Requests Ledger
Saat mengklik sebuah proyek (atau membuka menu **All Requests**):
- **Pemisah Otomatis Tahun & Kuartal:** Daftar request otomatis dikelompokkan dengan judul pemisah penuh seperti **`2026 · Q4 (Oct – Dec)`**, lengkap dengan ringkasan cepat di kanan bar (`jumlah reqs`, `Avg %`, `On Track`, `At Risk`, `Overdue`).
- **Fitur Sort By (8 Opsi):** Urutkan berdasarkan *Quarter & Start Date (Newest/Oldest)*, *Planned Finish (Earliest)*, *Health Priority (Overdue → At Risk)*, *Progress % (Lowest/Highest)*, *Item Status (A→Z)*, atau *Title (A→Z)*.
- **Toggle Grouping:** Checkbox `Group by Year & Quarter` memungkinkan pengguna beralih antara tampilan ber-sekat kuartal atau *flat list*.
- **Live Preview saat Input/Edit Request:** Saat mengisi tanggal atau progress di modal request, sistem langsung menghitung pratinjau *Progress Stage, Health, Delivery, Durasi, Expected %, Quarter,* dan *Responsible PMO* secara real-time sebelum disimpan — termasuk peringatan otomatis jika tanggal melewati *Time Horizon* proyek (dengan opsi **Auto-Extend Horizon**).

---

### 📈 F. PMO Performance Analytics
Mengevaluasi beban kerja dan kinerja tiap **Project Admin**:
- **Workload & Health by PMO:** Bar bertumpuk penuh **100% per PMO** memperlihatkan proporsi kesehatan (*On Track, At Risk, Overdue, Unassessed*) lengkap dengan legenda warna, tooltip jumlah per segmen, serta angka total request & TC di atas bar.
- **On-Time Delivery Rate:** Persentase ketepatan penyelesaian per PMO.
- **Interactive Drilldown:** Klik baris/bar PMO mana saja untuk membuka kartu profil metrik detail atau langsung memfilter seluruh dashboard ke PMO tersebut.
- **Kredit Historis Akurat:** Jika terjadi handover, request lama tetap dihitung ke PMO lama dan request baru ke PMO baru.

---

### ⚙️ G. Admin Panel & Utilitas
- **SSO Users & Roles:** Daftarkan pengguna baru, ubah role/status (`Active`/`Disabled`), atau reset password.
- **1-Click Migration Importer:** Upload file JSON migrasi (misal `bajau_migration_2025_2026.json`) dengan pilihan mode `REPLACE` atau `APPEND`.
- **Recalculate All Now:** Hitung ulang seluruh *Health, Delivery Time, Active Years,* dan *Horizon* pada seluruh baris database dalam satu klik.
- **Activity Audit Log:** Mencatat 80 aktivitas terakhir (login, pembuatan/edit/hapus proyek, request, user, dan handover) lengkap dengan waktu WIB & pelakunya.
- **Export CSV:** Mengunduh seluruh request sesuai filter aktif ke format CSV (UTF-8 BOM, langsung rapi saat dibuka di Microsoft Excel).
- **Coming Soon:** Slot menu `Timesheet` dan `Finance Requestor` sudah disiapkan untuk pengembangan fase berikutnya.

---

## 🎨 4. Aturan Bisnis, Status Warna & Formula Otomatis

### A. Peta Warna 10 Item Status & Hubungannya dengan Progress Stage (Auto)

Di aplikasi terdapat dua konsep status yang saling melengkapi:
1. **Item Status (Manual — 10 pilihan):** Status bisnis nyata yang dipilih user saat mengisi/mengedit request.
2. **Progress Stage (Auto — 4 kategori):** Pengelompokan otomatis oleh sistem untuk kebutuhan kalkulasi **Health Engine** dan KPI.

| Item Status (Pilihan User) | Badge Warna | Kondisi Umum | Progress Stage (Auto) |
|---|:---:|---|---|
| `Success` | 🟢 Hijau (`✓`) | Selesai 100% | `COMPLETED` *(jika 100%)* |
| `DONE` | 🟢 Hijau (`✓`) | Selesai 100% | `COMPLETED` *(jika 100%)* |
| `Success with Notes` | 🩵 Teal (`✓`) | Selesai dengan catatan | `COMPLETED` *(jika 100%)* |
| `Partially Success` | 🍏 Lime (`◐`) | Selesai sebagian | `COMPLETED` *(100%)* / `ON PROGRESS` *(<100%)* |
| `ON Progress` | 🔵 Biru (`▶`) | Sedang dikerjakan | `ON PROGRESS` |
| `BA Rejected` | 🩷 Rose (`✕`) | Ditolak BA *(Special Rule)* | **Auto 100% → `COMPLETED`** |
| `Pending` | 🟠 Amber (`⏸`) | Ditunda / menunggu pihak lain | `UNIDENTIFIED` *(selama <100%)* |
| `Freeze` | 🧊 Slate (`❄`) | Dibekukan sementara | `UNIDENTIFIED` *(selama <100%)* |
| `Internal MTSI` | 🟣 Ungu (`★`) | Pekerjaan internal MTSI | Mengikuti Progress / Actual Start |
| `Not Started Yet` | ⚪ Abu (`○`) | Belum mulai | `NOT STARTED` *(selama <100%)* |

> [!TIP]
> **Special Case — `BA Rejected`:** Ketika status dipilih **`BA Rejected`**, sistem otomatis mengunci **Progress = `100%`** dan menandai *Progress Stage* sebagai **`COMPLETED`** (karena siklus request dianggap sudah ditutup/selesai diproses).

---

### B. Warna Baris (*Row Tinting & Left Accent Border*)
- 🔴 **Merah lembut + garis merah:** Request/Proyek `OVERDUE`.
- 🟠 **Kuning lembut + garis oranye:** Request/Proyek `AT RISK`.
- 🩷 **Magenta lembut + garis rose:** Request berstatus `BA Rejected`.
- 🟢 **Hijau lembut + garis hijau:** Selesai (`COMPLETED`) & `ON TRACK`.
- 🔵 **Biru lembut + garis biru:** Sedang berjalan (`ON PROGRESS`) & `ON TRACK`.
- 🧊 **Abu kebiruan + garis slate:** `Pending` / `Freeze` (`UNIDENTIFIED`).
- ⚪ **Putih bersih + garis abu muda:** `Not Started Yet`.

---

### C. Formula Kalkulasi Otomatis (Health & Delivery Engine)

Semua perhitungan menggunakan tanggal hari ini zona **WIB (UTC+7)** dan durasi inklusif ($\text{End} - \text{Start} + 1\text{ hari}$):

1. **Step 1 — Progress Stage (Auto):**
   - Jika `Progress >= 100%` (atau `BA Rejected`) → **`COMPLETED`**
   - Else jika `Item Status` ∈ `{Pending, Freeze}` → **`UNIDENTIFIED`**
   - Else jika `Item Status == "Not Started Yet"` → **`NOT STARTED`**
   - Else jika ada `Actual Start` atau `Progress > 0%` atau `Item Status == "ON Progress"` → **`ON PROGRESS`**
   - Selain itu → **`NOT STARTED`**

2. **Step 2 — Project Health (Auto, Toleransi 5%):**
   - **Saat `COMPLETED`:**
     - Jika `Actual Days > Plan Days` → 🔴 **`OVERDUE`**
     - Selain itu → 🟢 **`ON TRACK`**
   - **Saat `ON PROGRESS`:**
     - Jika `TODAY > Plan Finish` → 🔴 **`OVERDUE`**
     - Selain itu hitung `Expected %`:
       $$\text{Expected \%} = \text{round}\left(\frac{\text{TODAY} - \text{Plan Start} + 1}{\text{Plan Days}} \times 100\right)$$
     - Jika `Actual Progress >= Expected % - 5%` → 🟢 **`ON TRACK`**
     - Jika `Actual Progress < Expected % - 5%` → 🟠 **`AT RISK`**
   - **Saat `UNIDENTIFIED` / `NOT STARTED`:** → ⚪ **`UNASSESSED`**

3. **Step 3 — Delivery Time Status:**
   - Target = `Promised Date` *(jika diisi)*, jika kosong gunakan `Plan Finish`.
   - Jika sudah ada `Actual Finish`: `Actual Finish <= Target` → **`On Time`**, else **`Delayed`**.
   - Jika masih `ON PROGRESS` dan `TODAY > Target` → **`Delayed`**.
   - Selain itu → **`Undefined`**.

4. **Step 4 — Rollup Health Proyek (Parent Project):**
   - Ada minimal 1 request **aktif** (`ON PROGRESS`) yang `OVERDUE` → Proyek **`OVERDUE`**.
   - Else ada minimal 1 request **aktif** yang `AT RISK` → Proyek **`AT RISK`**.
   - Else jika semua `UNASSESSED` atau 0 request → **`UNASSESSED`**.
   - Selain itu → **`ON TRACK`**.

---

## 🔄 5. Swimlane & Alur Kerja Operasional

### A. End-to-End Operational Swimlane

```mermaid
flowchart TD
    subgraph ADMIN["🛡️ Admin"]
        A1["Register User & Role\n(Admin / Project Admin / PM / Guest)"]
        A2["Import Data JSON /\nRecalculate & Audit Log"]
    end

    subgraph OPS["🧑‍💻 Project Manager & Project Admin"]
        B1["Login (Email+Password / Google SSO)"]
        B2["Buat / Edit Project\n(Template, Client, Horizon, Assign Project Admin)"]
        B3["Input / Update Request\n(Plan, Actual, Progress %, Item Status)"]
        B4["Catat PMO Handover\n(Jika ada pergantian PIC)"]
    end

    subgraph SYS["⚙️ Auto-Engine (Vercel SG + Supabase Postgres)"]
        C1["Verifikasi Sesi & RBAC\n(15 Menit Sliding Timeout)"]
        C2["Hitung Otomatis:\nStage, Health 5%, Delivery, Quarter & Carryover"]
        C3["Auto-Resolve PMO per Request\nberdasarkan Plan Start Date"]
        C4["Simpan ke PostgreSQL +\nCatat Activity Audit Log"]
    end

    subgraph MGMT["👀 Guest / Management"]
        D1["Pantau Grand Dashboard\n(Overall Progress %, Health Mix, Exception Inbox)"]
        D2["Cek Gantt Timeline, Projects Catalog,\nPMO Performance & Export CSV"]
    end

    A1 --> B1
    A2 --> C4
    B1 --> C1
    C1 --> B2
    B2 --> B3
    B2 --> B4
    B3 --> C2
    B4 --> C3
    C2 --> C3
    C3 --> C4
    C4 --> D1
    D1 --> D2
```

### B. Alur Time-Based PMO Handover (Serah-Terima Berbasis Tanggal)

```mermaid
sequenceDiagram
    actor User as Project Manager / Admin
    participant UI as Web Dashboard
    participant API as Supabase Edge Function (pmo-api)
    participant DB as PostgreSQL (projects & project_pmo_history)

    User->>UI: Buka "PMO History" pada Project X
    User->>UI: Input PMO Baru (Project Admin B) & Effective From (mis. 2026-07-01)
    UI->>API: RPC saveProjectPmoHandover
    API->>DB: Cek apakah PMO sebelumnya (A) belum punya histori
    alt Belum ada baris histori
        API->>DB: Auto-seed periode PMO A (Horizon Start s/d 2026-06-30)
    end
    API->>DB: Insert periode PMO B (2026-07-01 s/d Present)
    API->>DB: Auto-chain effective_to & update pemilik aktif di tabel projects
    API-->>UI: Return pmoHistory & latestPmoId terbaru
    UI-->>User: Request sebelum 1 Jul tetap milik A, mulai 1 Jul otomatis milik B!
```

---

## 🏗️ 6. Arsitektur Sistem & Skema Database

### A. Diagram Arsitektur Production (Low-Latency Singapore Stack)

```mermaid
flowchart LR
    U["🌐 Browser Pengguna\n(Desktop / Mobile)"]
    V_CDN["⚡ Vercel Global CDN\nStatic HTML, CSS, Vanilla JS"]
    V_FN["🚀 Vercel Serverless API\nRegion: sin1 (Singapore)\n/api/rpc & /api/health"]
    S_EDGE["🔧 Supabase Edge Function\npmo-api (Deno TS)\nRegion: ap-southeast-1 (Singapore)"]
    S_DB[("🐘 Supabase PostgreSQL 17\n7 Tabel · RLS Locked\nap-southeast-1 (Singapore)")]
    G_SSO["🔐 Google OAuth 2.0\n(Opsional via GOOGLE_CLIENT_ID)"]

    U -->|"HTTPS GET"| V_CDN
    U -->|"HTTPS POST /api/rpc"| V_FN
    V_FN -->|"Verifikasi Token (jika SSO)"| G_SSO
    V_FN -->|"Same-Region Call (~10-40ms)"| S_EDGE
    S_EDGE -->|"Service Role Key (Parallel Queries)"| S_DB
```

### B. Ringkasan Tech Stack, Keamanan & Performa
- **Frontend (`public/`):** Lightweight Vanilla HTML/CSS/JS modular (`app-core.js`, `app-views.js`, `app-modals.js`) tanpa framework berat — 100% *CSP-safe* (tanpa inline `onclick` & tanpa tag `<form>`), sehingga loading instan dan tahan blokir browser ketat (seperti Brave Shields).
- **API Proxy (`api/`):** Vercel Node.js `22.x` di region **Singapore (`sin1`)**. Menyembunyikan detail upstream, memvalidasi Google OAuth audience, dan menyediakan endpoint monitoring `/api/health`.
- **Backend (`supabase/functions/pmo-api/index.ts`):** Deno TypeScript Edge Function di **Singapore (`ap-southeast-1`)**.
- **Keamanan:**
  - Hashing password menggunakan **PBKDF2-SHA256** (100.000 iterasi + random 16-byte salt + constant-time compare).
  - **15-Minute Sliding Session Timeout:** Otomatis logout jika tidak ada aktivitas selama 15 menit (dengan peringatan 1 menit sebelum logout).
  - **Row Level Security (RLS) Locked:** Seluruh 7 tabel di PostgreSQL menonaktifkan akses langsung dari `anon` dan `authenticated`; semua akses wajib melewati otentikasi & pengecekan RBAC di `pmo-api`.
- **Performa Terukur (`v4.1`):**
  - Warm health check: **~164 ms**
  - Validasi sesi: **~227 ms**
  - Load penuh 19 proyek + 557 request + histori + log: **~393 ms**

---

### C. Skema Database (Entity-Relationship Diagram)

```mermaid
erDiagram
    app_users ||--o{ app_sessions : "has active sessions"
    app_users ||--o{ projects : "currently owns (pmo_user_id)"
    app_users ||--o{ project_pmo_history : "assigned in period"
    projects ||--o{ project_pmo_history : "tracks handover history"
    projects ||--o{ requests : "contains requests"

    app_users {
        text user_id PK
        text email UK
        text username UK
        text password_hash
        text first_name
        text last_name
        text role
        text status
        text avatar_color
        timestamptz last_login_at
    }

    app_sessions {
        text token PK
        text user_id FK
        timestamptz created_at
        timestamptz expires_at
    }

    projects {
        text project_id PK
        text project_name UK
        text client_name
        text category
        text service_type
        text template_type
        text pmo_user_id FK
        date horizon_start
        date horizon_end
        text status
    }

    project_pmo_history {
        text history_id PK
        text project_id FK
        text pmo_user_id FK
        date effective_from
        date effective_to
        text handover_note
        text created_by
    }

    requests {
        text request_id PK
        text project_id FK
        text title
        int origin_year
        text active_years
        text quarter
        boolean is_carryover
        date plan_start
        date plan_end
        date actual_start
        date actual_end
        int progress_pct
        text test_status
        text project_status_auto
        text project_health_auto
        text delivery_time_status
        int test_cases_count
    }

    activity_logs {
        bigint log_id PK
        timestamptz timestamp_wib
        text actor_email
        text actor_name
        text entity_type
        text entity_id
        text action
        text summary
    }

    app_configs {
        text config_key PK
        text config_value
        text category
        text description
    }
```

---

## ❓ 7. QnA — Pertanyaan yang Sering Diajukan

### 🔐 Akses & Login

**Q1: Bagaimana cara pengguna baru bisa login ke aplikasi ini?**  
A: Pengguna tidak bisa daftar sendiri (*no self-registration*). **Admin** harus mendaftarkan Email, Username, Role, dan Password pengguna tersebut terlebih dahulu melalui menu **Admin Panel → SSO Users & Roles → + Register SSO User**. Setelah terdaftar, pengguna bisa langsung login di tab **User Login**.

**Q2: Kenapa saya otomatis keluar (logout) sendiri setelah ditinggal sebentar?**  
A: Demi keamanan data proyek, sistem menerapkan **15-minute idle auto-logout**. Jika tidak ada interaksi selama 14 menit, akan muncul notifikasi peringatan 1 menit sebelum sesi berakhir. Cukup gerakkan mouse atau klik sesuatu untuk memperpanjang sesi secara otomatis.

**Q3: Apakah tombol "Continue with Google SSO" sudah bisa dipakai?**  
A: Infrastruktur backend & frontend-nya sudah siap 100%, namun saat ini sengaja belum diaktifkan. Untuk mengaktifkannya kapan saja, cukup buat Web OAuth Client ID di Google Cloud Console lalu pasang variable `GOOGLE_CLIENT_ID` di Vercel Environment Variables dan redeploy.

**Q4: Bagaimana cara mengganti password atau warna avatar saya?**  
A: Klik tombol **Edit Profile** di kartu profil Anda pada sidebar kiri. Anda bisa mengubah nama, username, warna avatar, dan mengganti password (minimal 6 karakter). Role hanya dapat diubah oleh Admin.

---

### 📊 Proyek, Request & Status

**Q5: Apa bedanya "Item Status" dengan "Progress Stage (Auto)"?**  
A: **Item Status** adalah status kerja detail yang Anda pilih manual (ada 10 pilihan seperti `ON Progress`, `Success`, `Success with Notes`, `Pending`, `Freeze`, `BA Rejected`, dll.). Sementara **Progress Stage (Auto)** adalah 4 kategori besar (`NOT STARTED`, `ON PROGRESS`, `COMPLETED`, `UNIDENTIFIED`) yang dihitung otomatis oleh sistem dari *Progress %*, *Actual Start*, dan *Item Status* agar rumus **Health** bekerja akurat.

**Q6: Kenapa saat saya pilih status `BA Rejected`, progress otomatis menjadi 100% dan `COMPLETED`?**  
A: Karena secara aturan bisnis PMO, item yang berstatus `BA Rejected` dianggap siklus penanganannya sudah selesai/ditutup — tidak lagi menggantung sebagai beban *On Progress* atau memicu status *Overdue*.

**Q7: Kenapa beberapa proyek tidak muncul saat saya klik filter tahun `2027`?**  
A: Ini fitur yang disengaja (*auto-hide empty scope*). Proyek yang tidak memiliki request yang direncanakan selesai di 2027 atau masih *On Progress* hingga 2027 akan disembunyikan otomatis agar tampilan fokus hanya pada proyek yang relevan di tahun tersebut. Klik **All** untuk melihat seluruh proyek kembali.

**Q8: Bagaimana cara mengganti PIC/PMO proyek tanpa merusak data performa PMO lama?**  
A: Jangan asal timpa di dropdown biasa jika proyek sudah berjalan lintas waktu — klik tombol **PMO History / PMO Handover** pada proyek tersebut, lalu masukkan **PMO Baru** dan tanggal **Effective From**. Sistem akan otomatis menjaga semua request sebelum tanggal tersebut tetap tercatat milik PMO lama, dan request mulai tanggal handover menjadi milik PMO baru.

**Q9: Kenapa nama Project Manager tidak muncul saat mau assign Responsible PMO?**  
A: Sesuai kebijakan operasional, hanya pengguna ber-role **Project Admin** yang dapat di-assign sebagai penanggung jawab proyek. **Project Manager** tetap punya akses penuh untuk melihat, membuat, dan mengedit proyek maupun request.

---

### 🛠️ Teknis, Hosting & Pengembangan

**Q10: Kenapa akses pertama kali di pagi hari kadang terasa sedikit lama (2–3 detik), tapi klik berikutnya sangat cepat?**  
A: Aplikasi berjalan di **Vercel & Supabase Free Tier** yang menempatkan server *serverless* ke mode hemat daya (*cold start*) saat lama tidak dipakai. Setelah request pertama membangunkan server (di Singapore `sin1` / `ap-southeast-1`), respon berikutnya sangat cepat (**~160–400 ms**).

**Q11: Apa saja limitasi dari paket hosting gratis (Vercel + Supabase Free Tier) saat ini?**  
A:
- **Supabase Free Tier:** Kapasitas database **500 MB** (saat ini data ~557 request baru memakai < 2% kapasitas), dan proyek dapat **auto-pause** jika tidak ada aktivitas sama sekali selama **7 hari berturut-turut** (bisa di-restore 1 klik dari dashboard Supabase).
- **Vercel Hobby (Free):** Cukup sangat lega untuk pemakaian internal tim (ratusan hingga ribuan akses/hari), menggunakan subdomain `.vercel.app` (bisa dihubungkan ke custom domain kantor kapan saja).

**Q12: Bagaimana jika suatu saat aplikasi ingin dipindahkan ke server kantor (On-Premise)?**  
A: Sangat mudah! Karena seluruh database sudah menggunakan **PostgreSQL standar** (dengan file skema migrasi di `supabase/migrations/0001_init_bajau_pmo_schema.sql`) dan seluruh kode tersimpan rapi di GitHub, tim System Engineering cukup menyiapkan server Node.js/Docker + PostgreSQL lalu melakukan dump & restore data tanpa menulis ulang aplikasi.

---

## 📜 8. Riwayat Versi & Kebijakan Update Dokumen

> [!NOTE]
> **Living Document Policy:** Dokumen `PRODUCT_KNOWLEDGE.md` ini adalah dokumen hidup (*living documentation*). Setiap kali ada penambahan fitur, perubahan aturan bisnis, perbaikan arsitektur, atau penyesuaian UI di masa mendatang, dokumen ini **wajib ikut diperbarui** dan di-commit ke Git bersamaan dengan perubahan kode.

| Versi | Tanggal | Ringkasan Perubahan Utama |
|---|---|---|
| **v4.1** | 2 Des 2026 | • Projects Catalog diubah menjadi **Executive Project List** penuh dengan tipografi bold & Sort Projects.<br/>• Penambahan **Color Coding** kaya untuk 10 Item Status + row tinting di semua daftar.<br/>• Judul pemisah otomatis **Year & Quarter** (`2026 · Q4 (Oct – Dec)`) + **Sort By** (8 opsi) & toggle grouping di Project Detail & All Requests.<br/>• Bar **Workload & Health by PMO** diubah menjadi **100% full-width** per PMO lengkap dengan legenda warna & tooltip detail.<br/>• Migrasi region Vercel Serverless ke **Singapore (`sin1`)** + optimasi query paralel di `pmo-api` (~5× lebih cepat).<br/>• Pembuatan dokumen `PRODUCT_KNOWLEDGE.md`. |
| **v4.0** | 1 Des 2026 | • Migrasi penuh dari Google Apps Script ke **Vercel + Supabase PostgreSQL 17**.<br/>• Implementasi autentikasi PBKDF2-SHA256, 15m sliding session, RBAC 4 role, Time-Based PMO Handover, Frozen Gantt Timeline, Overall Progress KPI, dan 1-Click JSON Migration Importer (19 Proyek & 557 Request). |
