# Dokumentasi Teknis Sistem — PortOps Digital

## 1. Tujuan & Ruang Lingkup

Dokumen ini menjelaskan arsitektur teknis prototype **Transformasi Digital Sistem Operasional Pelabuhan** (`PortOps Digital`). Prototype ini memisahkan lapisan antarmuka pengguna (**frontend**) dan layanan data/bisnis (**backend**) serta menyediakan modul **Mock API INSW** karena kredensial dan dokumentasi resmi Indonesia National Single Window (INSW) belum tersedia.

## 2. Arsitektur Sistem

```mermaid
flowchart LR
  User["Pengguna (Browser)"] --> FE["Frontend: React + Vite (Port 5173)"]
  FE -->|"/api/* (REST + JWT)"| BE["Backend: Express API (Port 4000)"]
  BE --> Auth["JWT & RBAC Middleware"]
  BE --> Store["Data Store Lokal (Simulasi)"]
  BE --> MockINSW["Mock API INSW Adapter"]
  BE --> Docs["OpenAPI 3.0.3 (/api/docs)"]
  BE --> Report["Laporan Pengujian Aktual (JSON)"]
```

- **Frontend (`frontend/`)**: Dibangun dengan React 18, Vite, dan Vanilla CSS responsif tanpa ketergantungan pada framework CSS eksternal.
- **Backend (`backend/`)**: REST API berbasis Node.js + Express, dilengkapi Swagger UI, autentikasi JWT (`jsonwebtoken` + `bcryptjs`), dan validasi skema input.
- **Pemisahan Kontrak**: Saat kredensial & dokumentasi resmi INSW tersedia di masa depan, cukup mengganti implementasi adapter di `backend/src/services/inswMockService.js` tanpa mengubah lapisan antarmuka pengguna.

## 3. Matriks Otorisasi (RBAC)

| Aksi / Modul | ADMIN | OPERATOR | AUDITOR |
| :--- | :---: | :---: | :---: |
| Melihat Dashboard & Tren | Ya | Ya | Ya |
| Melihat Jadwal Kapal & Dermaga | Ya | Ya | Ya |
| Tambah / Ubah Jadwal Kapal | Ya | Ya | Tidak (`403`) |
| Hapus Jadwal Kapal | Ya | Tidak (`403`) | Tidak (`403`) |
| Kirim Dokumen Mock API INSW | Ya | Ya | Tidak (`403`) |
| Melihat Log Mock API INSW | Ya | Ya | Ya |
| Melihat Laporan Pengujian & Dok API | Ya | Ya | Ya |
| Melihat Daftar Pengguna | Ya | Tidak (`403`) | Tidak (`403`) |
| Mencatat Simulasi Rollback | Ya | Tidak (`403`) | Tidak (`403`) |

## 4. Strategi Pengujian & Pelaporan Aktual

- **Backend**: Jest + Supertest (`backend/tests/unit` & `backend/tests/integration`) dengan reporter `json-summary` dan output JSON.
- **Frontend**: Vitest + React Testing Library + `jsdom` + `@vitest/coverage-v8` (`frontend/src/tests`).
- **Agregasi Nyata**: `npm run test:report` menjalankan kedua suite dan menggabungkan hasilnya menjadi:
  - `backend/reports/combined-test-report.json` (dibaca langsung oleh UI tab **Laporan Pengujian**).
  - `docs/LAPORAN_PENGUJIAN.md`.

## 5. Semantic Versioning (SemVer)

Versi tunggal dikelola di berkas `VERSION` dan disinkronkan ke seluruh `package.json` melalui `scripts/bump-version.js`:
- **PATCH** (`npm run version:patch`): Perbaikan bug yang kompatibel ke belakang.
- **MINOR** (`npm run version:minor`): Penambahan fitur baru yang kompatibel ke belakang.
- **MAJOR** (`npm run version:major`): Perubahan yang tidak kompatibel (*breaking changes*).

## 6. CI/CD Pipeline & Mekanisme Rollback

1. **GitHub Actions (`.github/workflows/ci-cd.yml`)**
   - Validasi sintaks & format SemVer (`npm run lint:check`).
   - Pengujian backend + upload artefak coverage.
   - Pengujian frontend + production build (`vite build`) + upload artefak.
   - Deployment berversi dengan verifikasi health check (`GET /api/health`) serta langkah rollback otomatis saat gagal (`if: failure()`).
2. **Release Tagging (`.github/workflows/release.yml`)**
   - Memvalidasi kesesuaian tag git `v*.*.*` dengan isi berkas `VERSION`, lalu membuat GitHub Release otomatis.
3. **Skrip Rollback Lokal**
   - `scripts/deploy.sh`: Menyalin artefak ke `.deployments/releases/v<versi>`, mengarahkan symlink `current`, dan memverifikasi `GET /api/health`. Bila gagal (atau `SIMULATE_FAIL=true`), memanggil `scripts/rollback.sh` secara otomatis.
   - `scripts/rollback.sh`: Mengembalikan symlink `current` ke rilis sehat sebelumnya dan mencatat kejadian pada `.deployments/history.log`.

## 7. Transparansi Simulasi

- Semua halaman menampilkan banner `MODE SIMULASI`.
- Semua record data operasional dan respons Mock API INSW memiliki flag eksplisit `isSimulated: true` dan `connectedToOfficialInsw: false`.
