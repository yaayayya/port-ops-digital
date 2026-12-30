# Dokumentasi API — PortOps Digital (Prototype)

- **Base URL Lokal:** `http://localhost:4000`
- **Swagger UI Interaktif:** `http://localhost:4000/api/docs`
- **Spesifikasi OpenAPI JSON:** `http://localhost:4000/api/openapi.json`
- **Status Integrasi INSW:** **SIMULASI (Mock API lokal)** — `connectedToOfficialInsw: false`

## Autentikasi

Endpoint terlindungi membutuhkan header:

```http
Authorization: Bearer <JWT_TOKEN>
```

### `POST /api/auth/login`
Login menggunakan email dan kata sandi.
- **Request Body:** `{ "email": "admin@pelabuhan.sim", "password": "Admin123!" }`
- **Response `200 OK`:** Token JWT dan objek `user` (`id`, `name`, `email`, `role`, `department`).

### `POST /api/auth/register`
Mendaftarkan pengguna baru dengan peran default `AUDITOR`.

### `GET /api/auth/me` *(JWT)*
Mengembalikan informasi pengguna yang sedang login.

### `GET /api/auth/users` *(ADMIN)*
Mengembalikan daftar seluruh pengguna simulasi (tanpa `passwordHash`).

## Operasional Pelabuhan

### `GET /api/dashboard/summary` *(JWT)*
Mengembalikan KPI agregat (`berthedVessels`, `waitingVessels`, `berthUtilizationPct`, `activeContainerTeu`, `inswTotal`), tren `throughputTrend`, status `berths`, dan log terbaru. Seluruh data bertanda `isSimulated: true`.

### `GET /api/vessels` *(JWT)*
Mendukung parameter query:
- `status`: `DIJADWALKAN | LABUH | SANDAR | BONGKAR_MUAT | BERANGKAT | SEMUA`
- `search`: pencarian nama kapal, nomor IMO, atau bendera

### `POST /api/vessels` *(ADMIN / OPERATOR)*
Menambahkan jadwal kapal baru. Validasi nomor IMO wajib berformat `IMO` + 7 digit angka.

### `PUT /api/vessels/:id` *(ADMIN / OPERATOR)*
Memperbarui data/status kapal dan menyinkronkan status okupansi dermaga terkait.

### `DELETE /api/vessels/:id` *(ADMIN)*
Menghapus data kapal simulasi dan mengosongkan dermaga yang ditempati.

## Simulasi Integrasi INSW (Mock API)

### `GET /api/mock-insw/health` *(Publik)*
Memastikan status adapter Mock API INSW dan menegaskan belum terhubung ke sistem resmi INSW.

### `POST /api/mock-insw/submit` *(ADMIN / OPERATOR)*
Mengirim dokumen simulasi ke Mock API INSW.

```json
{
  "documentType": "PIB",
  "documentNumber": "PIB-2026-88102",
  "importerExporter": "PT Samudera Logistik Nusantara",
  "vesselName": "KM Nusantara Express",
  "containerCount": 120,
  "scenario": "NORMAL"
}
```

Pemetaan skenario respon simulasi:
| Skenario | HTTP Status | Status Dokumen | Jalur |
| :--- | :---: | :--- | :---: |
| `NORMAL` | `201` | `DISETUJUI_SIMULASI` | `HIJAU` |
| `MANUAL_REVIEW` | `202` | `MENUNGGU_VERIFIKASI` | `KUNING` |
| `VALIDATION_ERROR` | `422` | `DITOLAK_SIMULASI` | `MERAH` |
| `TIMEOUT` | `504` | `GATEWAY_TIMEOUT_SIMULASI` | `null` |

### `GET /api/mock-insw/status/:refId` *(JWT)*
Memeriksa status dokumen simulasi berdasarkan `refId` (`INSW-SIM-*`).

### `GET /api/mock-insw/logs` *(JWT)*
Menampilkan riwayat seluruh transaksi Mock API INSW.

## Sistem, Versi & Laporan Pengujian

- `GET /api/health` *(Publik)* — Health check untuk deployment & rollback.
- `GET /api/system/version` *(Publik)* — Informasi Semantic Versioning aplikasi.
- `GET /api/system/test-report` *(JWT)* — Laporan aktual hasil eksekusi Jest & Vitest (`combined-test-report.json`).
- `GET /api/system/deployments` *(JWT)* — Riwayat deployment dan referensi skrip rollback.
- `POST /api/system/deployments/simulate-rollback` *(ADMIN)* — Mencatat simulasi rollback ke riwayat deployment.
