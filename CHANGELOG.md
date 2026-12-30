# Changelog

Seluruh perubahan penting pada proyek **PortOps Digital (Prototype Transformasi Digital Sistem Operasional Pelabuhan)** dicatat dalam dokumen ini.

Format mengacu pada [Keep a Changelog](https://keepachangelog.com/id/1.0.0/) dan penomoran versi mematuhi [Semantic Versioning 2.0.0](https://semver.org/lang/id/).

## [1.0.0] - 2026-12-26

### Ditambahkan
- Arsitektur terpisah **frontend** (`React + Vite + Vanilla CSS`) dan **backend** (`Express REST API`).
- Dashboard operasional pelabuhan dengan KPI, grafik arus petikemas (SVG), okupansi dermaga, jadwal kapal, dan log simulasi INSW.
- Modul **Simulasi Integrasi INSW (Mock API)** dengan 4 skenario uji (`NORMAL`, `MANUAL_REVIEW`, `VALIDATION_ERROR`, `TIMEOUT`) beserta penanda transparansi simulasi.
- Autentikasi **JWT** dan otorisasi **RBAC** (`ADMIN`, `OPERATOR`, `AUDITOR`).
- Automated testing: unit test dan integration test dengan **Jest + Supertest** (backend) serta **Vitest + Testing Library** (frontend).
- Generator laporan hasil pengujian aktual (`npm run test:report`) ke JSON dan Markdown (`docs/LAPORAN_PENGUJIAN.md`).
- Pipeline **CI/CD GitHub Actions** (`.github/workflows/ci-cd.yml` & `.github/workflows/release.yml`).
- Skrip **deployment berversi** (`scripts/deploy.sh`) dan **rollback otomatis** (`scripts/rollback.sh`).
- Spesifikasi **OpenAPI 3.0.3** (`/api/docs`), dokumentasi API, dan dokumentasi teknis sistem.
