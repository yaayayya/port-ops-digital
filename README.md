# PortOps Digital — Prototype Transformasi Digital Sistem Operasional Pelabuhan

> **PERHATIAN (MODE SIMULASI):** Prototype ini menggunakan **data simulasi lokal** dan **Mock API INSW** karena kredensial serta dokumentasi resmi API Indonesia National Single Window (INSW) belum tersedia. Aplikasi ini **tidak terhubung** ke sistem INSW sungguhan.

## Fitur Utama

1. **Arsitektur Terpisah (Frontend & Backend)**
   - **Frontend (`frontend/`):** React 18 + Vite + Vanilla CSS (port `5173`).
   - **Backend (`backend/`):** Node.js + Express REST API + OpenAPI 3.0.3 (port `4000`).
2. **Dashboard Operasional Pelabuhan** — KPI kapal sandar, antrean labuh, utilisasi dermaga, grafik arus petikemas (TEU), jadwal kapal, dan ringkasan log simulasi INSW.
3. **Modul Simulasi Integrasi INSW (Mock API)** — Mendukung pengiriman dokumen `PIB`, `PEB`, `RKSP`, `SPPB` dengan 4 skenario respon: `NORMAL` (201), `MANUAL_REVIEW` (202), `VALIDATION_ERROR` (422), dan `TIMEOUT` (504).
4. **Autentikasi & Otorisasi (RBAC)** — JWT authentication dengan 3 peran (`ADMIN`, `OPERATOR`, `AUDITOR`).
5. **Automated Testing** — Unit test & integration test menggunakan **Jest + Supertest** (backend) dan **Vitest + Testing Library** (frontend).
6. **CI/CD Pipeline (GitHub Actions)** — `.github/workflows/ci-cd.yml` dan `.github/workflows/release.yml`.
7. **Semantic Versioning (SemVer)** — Berkas `VERSION` (`1.0.0`), `CHANGELOG.md`, dan skrip `scripts/bump-version.js`.
8. **Mekanisme Rollback** — `scripts/deploy.sh` & `scripts/rollback.sh` dengan verifikasi `GET /api/health` otomatis.
9. **Laporan Pengujian Aktual** — Dihasilkan langsung dari eksekusi Jest & Vitest (`npm run test:report`) ke `docs/LAPORAN_PENGUJIAN.md` dan tampil di halaman **Laporan Pengujian**.
10. **Dokumentasi API & Teknis** — Swagger UI di `http://localhost:4000/api/docs`, `docs/DOKUMENTASI_API.md`, dan `docs/DOKUMENTASI_TEKNIS.md`.

## Akun Simulasi (Demo)

| Peran | Email | Kata Sandi | Hak Akses |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@pelabuhan.sim` | `Admin123!` | Akses penuh (termasuk hapus kapal, daftar pengguna, simulasi rollback) |
| `OPERATOR` | `operator@pelabuhan.sim` | `Operator123!` | Tambah/ubah jadwal kapal & kirim dokumen Mock API INSW |
| `AUDITOR` | `auditor@pelabuhan.sim` | `Auditor123!` | Baca-saja (dashboard, log INSW, laporan uji, dokumentasi) |

## Cara Menjalankan Secara Lokal

```bash
# 1. Masuk ke folder proyek
cd port-ops-digital

# 2. Instal dependensi backend & frontend
npm run install:all

# 3. Jalankan backend (port 4000) & frontend (port 5173) secara bersamaan
npm run dev
```

Atau jalankan di dua terminal terpisah:

```bash
# Terminal 1 (Backend API)
npm run dev:backend

# Terminal 2 (Frontend Web)
npm run dev:frontend
```

Buka di browser:
- **Aplikasi Web:** `http://localhost:5173`
- **Swagger UI / OpenAPI:** `http://localhost:4000/api/docs`
- **Health Check Backend:** `http://localhost:4000/api/health`

## Pengujian & Laporan Aktual

```bash
# Jalankan seluruh automated test + coverage + buat laporan aktual JSON & Markdown
npm run test:report
```

## Versioning (SemVer) & Rollback

```bash
# Validasi sintaks & SemVer
npm run lint:check

# Naikkan versi (contoh patch: 1.0.0 -> 1.0.1)
npm run version:patch

# Uji deployment lokal dengan health check
./scripts/deploy.sh 1.0.0

# Uji simulasi kegagalan deployment + auto-rollback
SIMULATE_FAIL=true ./scripts/deploy.sh 1.0.1
```
