import { apiRequest, getStoredToken, setStoredToken } from './api/client.js';
import {
  canMutateOperations,
  formatDateTime,
  formatNumber,
  getInswStatusBadge,
  getVesselStatusBadge,
  isAdmin,
} from './utils/format.js';

const state = {
  user: null,
  version: '1.0.0',
  activePage: 'dashboard',
  dashboard: null,
  vessels: [],
  berths: [],
  vesselFilter: 'SEMUA',
  vesselSearch: '',
  inswHealth: null,
  inswLogs: [],
  inswLastResponse: null,
  testReport: null,
  deployments: [],
  versionInfo: null,
  showVesselModal: false,
  feedback: '',
  error: '',
};

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard Operasional', section: 'Operasi' },
  { id: 'vessels', label: 'Kapal & Dermaga', section: 'Operasi' },
  { id: 'insw', label: 'Simulasi INSW (Mock)', section: 'Operasi' },
  { id: 'tests', label: 'Laporan Pengujian', section: 'Rekayasa' },
  { id: 'cicd', label: 'Versi, CI/CD & Rollback', section: 'Rekayasa' },
  { id: 'docs', label: 'Dokumentasi API', section: 'Rekayasa' },
];

const PAGE_TITLES = {
  dashboard: {
    title: 'Dashboard Operasional Pelabuhan',
    subtitle: 'Ringkasan aktivitas kapal, okupansi dermaga, dan simulasi Mock API INSW',
  },
  vessels: {
    title: 'Manajemen Kapal & Dermaga',
    subtitle: 'Penjadwalan kapal dan alokasi dermaga berbasis peran (RBAC)',
  },
  insw: {
    title: 'Simulasi Integrasi INSW (Mock API)',
    subtitle: 'Pengujian pertukaran dokumen PIB/PEB/RKSP/SPPB secara lokal tanpa kredensial resmi',
  },
  tests: {
    title: 'Laporan Hasil Pengujian Aktual',
    subtitle: 'Agregasi nyata dari hasil eksekusi automated test backend dan frontend',
  },
  cicd: {
    title: 'Versi, CI/CD & Rollback',
    subtitle: 'Semantic Versioning, GitHub Actions pipeline, dan mekanisme pemulihan deployment',
  },
  docs: {
    title: 'Dokumentasi API & Teknis',
    subtitle: 'Referensi endpoint REST API dan berkas arsitektur sistem',
  },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBanner(compact = false) {
  return `
    <div class="sim-banner" role="status">
      <strong>MODE SIMULASI</strong>
      <span>${
        compact
          ? 'Data operasional &amp; Mock API INSW bersifat simulasi lokal (bukan koneksi resmi INSW).'
          : 'Seluruh data operasional pelabuhan dan integrasi API Indonesia National Single Window (INSW) pada prototype ini merupakan simulasi lokal (Mock API), karena kredensial dan dokumentasi resmi INSW belum tersedia.'
      }</span>
    </div>
  `;
}

function renderThroughputChart(data = []) {
  if (!data.length) return '<div class="empty-state">Tidak ada data tren arus petikemas.</div>';
  const maxVal = Math.max(...data.flatMap((d) => [Number(d.inboundTeu) || 0, Number(d.outboundTeu) || 0]), 100);
  const w = 560, h = 190, pl = 42, pb = 28, pt = 14;
  const cw = w - pl - 14, ch = h - pt - pb;
  const gw = cw / data.length, bw = Math.min(24, gw * 0.34);

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const y = pt + ch - ch * t;
      return `<line x1="${pl}" y1="${y}" x2="${w - 10}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3"/>
        <text x="${pl - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">${Math.round(maxVal * t)}</text>`;
    })
    .join('');

  const bars = data
    .map((d, i) => {
      const cx = pl + gw * i + gw / 2;
      const inH = ((Number(d.inboundTeu) || 0) / maxVal) * ch;
      const outH = ((Number(d.outboundTeu) || 0) / maxVal) * ch;
      return `<rect x="${cx - bw - 2}" y="${pt + ch - inH}" width="${bw}" height="${inH}" rx="3" fill="#0369a1"><title>${esc(d.day)} Inbound: ${d.inboundTeu} TEU</title></rect>
        <rect x="${cx + 2}" y="${pt + ch - outH}" width="${bw}" height="${outH}" rx="3" fill="#38bdf8"><title>${esc(d.day)} Outbound: ${d.outboundTeu} TEU</title></rect>
        <text x="${cx}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#475569">${esc(d.day)}</text>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="Grafik simulasi arus petikemas TEU">
      ${grid}${bars}
    </svg>
    <div class="chart-legend">
      <span><i class="legend-dot" style="background:#0369a1"></i>Inbound / Bongkar (TEU - Simulasi)</span>
      <span><i class="legend-dot" style="background:#38bdf8"></i>Outbound / Muat (TEU - Simulasi)</span>
    </div>
  `;
}

function renderLogin() {
  return `
    <div class="login-shell">
      ${renderBanner(false)}
      <main class="login-grid">
        <section class="login-hero">
          <div>
            <div class="login-brand">
              <div class="brand-mark">⚓</div>
              <div>
                <div style="font-weight:700;font-size:16px">PortOps Digital</div>
                <div style="font-size:12px;color:#94a3b8">Prototype v${esc(state.version)}</div>
              </div>
            </div>
            <h1>Transformasi Digital Sistem Operasional Pelabuhan</h1>
            <p>Platform prototype berarsitektur frontend &amp; backend terpisah untuk pemantauan dermaga, penjadwalan kapal, simulasi pertukaran dokumen kepabeanan (Mock API INSW), serta pelaporan pengujian otomatis.</p>
            <div class="hero-points">
              <div class="hero-point">• Arsitektur terpisah: Frontend (port 5173) &amp; Backend REST API (port 4000)</div>
              <div class="hero-point">• Autentikasi JWT &amp; otorisasi berbasis peran (RBAC)</div>
              <div class="hero-point">• Mock API INSW dengan 4 skenario uji respons</div>
            </div>
          </div>
          <div style="font-size:11.5px;color:#94a3b8;margin-top:32px">Seluruh data adalah simulasi lokal. Tidak terhubung ke server resmi INSW.</div>
        </section>

        <section class="login-panel">
          <h2>Masuk ke Sistem</h2>
          <p class="login-subtitle">Gunakan akun simulasi untuk menguji hak akses Admin, Operator, atau Auditor.</p>
          ${state.error ? `<div class="alert alert-error" style="margin-bottom:14px">${esc(state.error)}</div>` : ''}
          <form id="login-form">
            <div class="form-group">
              <label for="login-email">Email</label>
              <input id="login-email" type="email" class="form-control" value="admin@pelabuhan.sim" required />
            </div>
            <div class="form-group">
              <label for="login-password">Kata Sandi</label>
              <input id="login-password" type="password" class="form-control" value="Admin123!" required />
            </div>
            <button id="login-submit-btn" type="submit" class="btn btn-primary" style="width:100%;padding:10px 14px">Masuk</button>
          </form>
          <div class="demo-accounts">
            <div class="demo-accounts-title">Pilih Cepat Akun Simulasi</div>
            <div class="demo-account-list">
              <button type="button" class="demo-btn" data-demo-email="admin@pelabuhan.sim" data-demo-pass="Admin123!"><strong>Admin</strong><span>Akses penuh</span></button>
              <button type="button" class="demo-btn" data-demo-email="operator@pelabuhan.sim" data-demo-pass="Operator123!"><strong>Operator</strong><span>Kapal &amp; INSW</span></button>
              <button type="button" class="demo-btn" data-demo-email="auditor@pelabuhan.sim" data-demo-pass="Auditor123!"><strong>Auditor</strong><span>Baca saja</span></button>
            </div>
          </div>
        </section>
      </main>
    </div>
  `;
}

function renderDashboardView() {
  if (!state.dashboard) return '<div class="card empty-state">Memuat data ringkasan operasional (simulasi)...</div>';
  const { kpis, throughputTrend, berths, recentVessels, recentInsw, generatedAt } = state.dashboard;

  return `
    <div class="toolbar">
      <div class="toolbar-left">
        <span class="badge badge-sim">DATA SIMULASI LOKAL</span>
        <span style="font-size:12px;color:var(--text-muted)">Diperbarui: ${esc(formatDateTime(generatedAt))}</span>
      </div>
      <button id="refresh-dashboard-btn" class="btn btn-secondary btn-sm">Muat Ulang</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top"><span>Kapal Sandar / Bongkar Muat</span></div>
        <div class="kpi-value">${kpis.berthedVessels}</div>
        <div class="kpi-foot"><span>Antrean labuh: ${kpis.waitingVessels} kapal</span><span>Simulasi</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Utilisasi Dermaga</span></div>
        <div class="kpi-value">${kpis.berthUtilizationPct}%</div>
        <div class="kpi-foot"><span>Terisi: ${kpis.occupiedBerths}/${kpis.totalBerths} dermaga</span><span>Simulasi</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Kapasitas Muatan Aktif</span></div>
        <div class="kpi-value">${formatNumber(kpis.activeContainerTeu)} TEU</div>
        <div class="kpi-foot"><span>Total jadwal: ${kpis.totalVessels} kapal</span><span>Simulasi</span></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span>Dokumen Mock INSW</span></div>
        <div class="kpi-value">${kpis.inswTotal}</div>
        <div class="kpi-foot"><span>Disetujui: ${kpis.inswApproved} · Pending: ${kpis.inswPending}</span><span>Mock API</span></div>
      </div>
    </div>

    <div class="grid-2-wide">
      <section class="card">
        <div class="card-header">
          <div><h2>Tren Arus Petikemas Mingguan</h2><div class="card-subtitle">Data simulasi inbound dan outbound (TEU)</div></div>
          <span class="badge badge-sim">SIMULASI</span>
        </div>
        ${renderThroughputChart(throughputTrend)}
      </section>

      <section class="card">
        <div class="card-header">
          <div><h2>Okupansi Dermaga</h2><div class="card-subtitle">Status ketersediaan dermaga saat ini</div></div>
          <span class="badge badge-sim">SIMULASI</span>
        </div>
        ${berths
          .map(
            (b) => `
          <div class="berth-item">
            <div class="berth-row-top">
              <div><strong style="font-size:13px">${esc(b.name)}</strong><div style="font-size:11.5px;color:var(--text-muted)">${esc(b.terminal)} · ${b.lengthMeters}m</div></div>
              <div style="display:flex;align-items:center;gap:8px">
                <span class="mono" style="font-size:12px;font-weight:600">${b.utilizationPct}%</span>
                <span class="badge ${b.status === 'TERISI' ? 'badge-info' : b.status === 'KOSONG' ? 'badge-success' : 'badge-warning'}">${esc(b.status)}</span>
              </div>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${b.utilizationPct}%;background:${b.status === 'PERAWATAN' ? '#94a3b8' : b.utilizationPct > 85 ? '#0c4a6e' : '#0284c7'}"></div></div>
          </div>`
          )
          .join('')}
      </section>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div><h2>Jadwal Kapal Terkini</h2><div class="card-subtitle">Ringkasan pergerakan kapal simulasi</div></div>
          <button class="btn btn-secondary btn-sm" data-nav="vessels">Kelola Kapal</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Kapal</th><th>Dermaga</th><th>Status</th><th>Kapasitas</th></tr></thead>
          <tbody>
            ${recentVessels
              .map((v) => {
                const st = getVesselStatusBadge(v.status);
                return `<tr>
                  <td><div style="font-weight:600">${esc(v.name)}</div><div class="mono" style="font-size:11px;color:var(--text-muted)">${esc(v.imoNumber)} · ${esc(v.flag)}</div></td>
                  <td class="mono">${esc(v.berthId || '-')}</td>
                  <td><span class="badge ${st.className}">${esc(st.label)}</span></td>
                  <td class="mono">${formatNumber(v.teuCapacity)} TEU</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table></div>
      </section>

      <section class="card">
        <div class="card-header">
          <div><h2>Log Simulasi INSW Terakhir</h2><div class="card-subtitle">Respon dari Mock API INSW lokal</div></div>
          <button class="btn btn-secondary btn-sm" data-nav="insw">Buka Simulator</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Referensi</th><th>Dokumen</th><th>Status</th></tr></thead>
          <tbody>
            ${recentInsw
              .map((item) => {
                const st = getInswStatusBadge(item.status);
                return `<tr>
                  <td><div class="mono" style="font-size:12px;font-weight:600">${esc(item.refId)}</div><div style="font-size:11.5px;color:var(--text-muted)">${esc(item.vesselName)}</div></td>
                  <td><strong>${esc(item.documentType)}</strong><div class="mono" style="font-size:11px;color:var(--text-muted)">${esc(item.documentNumber)}</div></td>
                  <td><span class="badge ${st.className}">${esc(st.label)}</span></td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table></div>
      </section>
    </div>
  `;
}

function renderVesselsView() {
  const canEdit = canMutateOperations(state.user?.role);
  const canDel = isAdmin(state.user?.role);
  const statuses = ['SEMUA', 'DIJADWALKAN', 'LABUH', 'SANDAR', 'BONGKAR_MUAT', 'BERANGKAT'];

  return `
    <section class="card">
      <div class="card-header">
        <div><h2>Manajemen Jadwal Kapal &amp; Dermaga</h2><div class="card-subtitle">Data simulasi lokal. Mutasi membutuhkan peran ADMIN atau OPERATOR.</div></div>
        <span class="badge badge-sim">DATA SIMULASI</span>
      </div>
      ${state.error ? `<div class="alert alert-error" style="margin-bottom:12px">${esc(state.error)}</div>` : ''}
      ${state.feedback ? `<div class="alert alert-success" style="margin-bottom:12px">${esc(state.feedback)}</div>` : ''}
      <div class="toolbar">
        <div class="toolbar-left">
          <input id="vessel-search-input" class="form-control" style="width:220px" placeholder="Cari nama / IMO / bendera..." value="${esc(state.vesselSearch)}" />
          <select id="vessel-status-filter" class="form-control" style="width:170px">
            ${statuses.map((s) => `<option value="${s}" ${state.vesselFilter === s ? 'selected' : ''}>Status: ${s}</option>`).join('')}
          </select>
          <button id="vessel-apply-filter" class="btn btn-secondary btn-sm">Terapkan</button>
        </div>
        ${canEdit ? '<button id="add-vessel-btn" class="btn btn-primary btn-sm">+ Tambah Kapal</button>' : ''}
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Kapal / IMO</th><th>Bendera</th><th>Kapasitas</th><th>Dermaga</th><th>Status</th>${canEdit ? '<th>Aksi</th>' : ''}</tr></thead>
        <tbody>
          ${
            state.vessels.length === 0
              ? `<tr><td colspan="6" class="empty-state">Tidak ada data kapal ditemukan.</td></tr>`
              : state.vessels
                  .map((v) => {
                    const st = getVesselStatusBadge(v.status);
                    return `<tr>
                      <td><div style="font-weight:600">${esc(v.name)}</div><div class="mono" style="font-size:11px;color:var(--text-muted)">${esc(v.imoNumber)}</div></td>
                      <td>${esc(v.flag)}</td>
                      <td class="mono">${formatNumber(v.teuCapacity)} TEU</td>
                      <td class="mono">${esc(v.berthId || '-')}</td>
                      <td><span class="badge ${st.className}">${esc(st.label)}</span></td>
                      ${
                        canEdit
                          ? `<td><div style="display:flex;gap:6px;align-items:center">
                              <select class="form-control vessel-status-select" data-id="${esc(v.id)}" style="padding:4px 6px;font-size:12px;width:135px">
                                ${statuses.filter((s) => s !== 'SEMUA').map((s) => `<option value="${s}" ${v.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                              </select>
                              ${canDel ? `<button class="btn btn-secondary btn-sm vessel-delete-btn" data-id="${esc(v.id)}" data-name="${esc(v.name)}">Hapus</button>` : ''}
                            </div></td>`
                          : ''
                      }
                    </tr>`;
                  })
                  .join('')
          }
        </tbody>
      </table></div>
    </section>
    ${
      state.showVesselModal
        ? `<div class="modal-backdrop">
            <div class="modal-card">
              <div class="card-header"><h3>Tambah Jadwal Kapal (Simulasi)</h3><button id="close-vessel-modal" class="btn btn-secondary btn-sm">Tutup</button></div>
              <form id="create-vessel-form">
                <div class="form-group"><label>Nama Kapal</label><input id="v-name" class="form-control" required placeholder="KM Bahari Mandiri"/></div>
                <div class="form-row">
                  <div class="form-group"><label>Nomor IMO</label><input id="v-imo" class="form-control mono" required value="IMO9876543"/></div>
                  <div class="form-group"><label>Bendera</label><input id="v-flag" class="form-control" required value="Indonesia"/></div>
                </div>
                <div class="form-row">
                  <div class="form-group"><label>Kapasitas (TEU)</label><input id="v-teu" type="number" class="form-control" value="1500"/></div>
                  <div class="form-group"><label>Dermaga</label>
                    <select id="v-berth" class="form-control">
                      <option value="">Belum ditentukan</option>
                      ${state.berths.filter((b) => b.status !== 'PERAWATAN').map((b) => `<option value="${esc(b.id)}">${esc(b.id)} — ${esc(b.name)}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="form-group"><label>Status</label>
                  <select id="v-status" class="form-control">
                    <option value="DIJADWALKAN">DIJADWALKAN</option>
                    <option value="LABUH">LABUH</option>
                    <option value="SANDAR">SANDAR</option>
                    <option value="BONGKAR_MUAT">BONGKAR_MUAT</option>
                  </select>
                </div>
                <div class="modal-actions">
                  <button type="button" id="cancel-vessel-modal" class="btn btn-secondary">Batal</button>
                  <button type="submit" class="btn btn-primary">Simpan Jadwal</button>
                </div>
              </form>
            </div>
          </div>`
        : ''
    }
  `;
}

function renderInswView() {
  const canSubmit = canMutateOperations(state.user?.role);
  return `
    <div class="alert alert-warning">
      <div><strong>Modul Simulasi — Mock API INSW (Belum Terintegrasi Resmi)</strong>
      <div style="margin-top:2px;font-size:12.5px">${esc(state.inswHealth?.reason || 'Kredensial dan dokumentasi resmi API INSW belum tersedia. Menggunakan Mock API lokal.')}</div></div>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <div><h2>Simulasi Pengiriman Dokumen INSW</h2><div class="card-subtitle">Endpoint: POST /api/mock-insw/submit</div></div>
          <span class="badge badge-sim">MOCK API</span>
        </div>
        ${!canSubmit ? `<div class="alert alert-warning" style="margin-bottom:12px">Peran Anda (${esc(state.user?.role)}) bersifat baca-saja.</div>` : ''}
        <form id="insw-mock-form">
          <div class="form-row">
            <div class="form-group"><label>Jenis Dokumen</label>
              <select id="insw-doc-type" class="form-control">
                <option value="PIB">PIB</option><option value="PEB">PEB</option><option value="RKSP">RKSP</option><option value="SPPB">SPPB</option>
              </select>
            </div>
            <div class="form-group"><label>Nomor Dokumen</label><input id="insw-doc-number" class="form-control mono" value="PIB-2026-88102" required/></div>
          </div>
          <div class="form-group"><label>Importir / Eksportir</label><input id="insw-company" class="form-control" value="PT Samudera Logistik Nusantara" required/></div>
          <div class="form-row">
            <div class="form-group"><label>Nama Kapal</label><input id="insw-vessel" class="form-control" value="KM Nusantara Express" required/></div>
            <div class="form-group"><label>Jumlah Petikemas</label><input id="insw-containers" type="number" class="form-control" value="120"/></div>
          </div>
          <div class="form-group"><label>Skenario Respon Mock API</label>
            <select id="insw-scenario" class="form-control">
              <option value="NORMAL">NORMAL — HTTP 201 Disetujui (Jalur Hijau)</option>
              <option value="MANUAL_REVIEW">MANUAL_REVIEW — HTTP 202 Menunggu Verifikasi (Jalur Kuning)</option>
              <option value="VALIDATION_ERROR">VALIDATION_ERROR — HTTP 422 Ditolak (Jalur Merah)</option>
              <option value="TIMEOUT">TIMEOUT — HTTP 504 Simulasi Gateway Timeout</option>
            </select>
          </div>
          <button id="insw-submit-btn" type="submit" class="btn btn-primary" style="width:100%" ${canSubmit ? '' : 'disabled'}>Kirim ke Mock API INSW</button>
        </form>
      </section>

      <section class="card">
        <div class="card-header">
          <div><h2>Inspektor Respon Mock API</h2><div class="card-subtitle">Status adapter &amp; output JSON aktual</div></div>
          <span class="badge badge-neutral mono">connectedToOfficialInsw: false</span>
        </div>
        <pre class="json-box" id="insw-response-json">${esc(JSON.stringify(state.inswLastResponse || state.inswHealth || {}, null, 2))}</pre>
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <div><h2>Riwayat Pengiriman Mock API INSW</h2><div class="card-subtitle">Seluruh entri ditandai dengan isSimulated: true</div></div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Ref ID</th><th>Dokumen</th><th>Perusahaan / Kapal</th><th>Skenario</th><th>Status</th><th>Waktu</th></tr></thead>
        <tbody>
          ${state.inswLogs
            .map((item) => {
              const st = getInswStatusBadge(item.status);
              return `<tr>
                <td class="mono" style="font-weight:600;font-size:12px">${esc(item.refId)}</td>
                <td><strong>${esc(item.documentType)}</strong><div class="mono" style="font-size:11px;color:var(--text-muted)">${esc(item.documentNumber)}</div></td>
                <td>${esc(item.importerExporter)}<div style="font-size:11.5px;color:var(--text-muted)">${esc(item.vesselName)} · ${item.containerCount} box</div></td>
                <td class="mono" style="font-size:11.5px">${esc(item.scenario)}</td>
                <td><span class="badge ${st.className}">${esc(st.label)}</span></td>
                <td style="font-size:12px">${esc(formatDateTime(item.submittedAt))}</td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table></div>
    </section>
  `;
}

function renderTestReportView() {
  if (!state.testReport || !state.testReport.available) {
    return `<div class="card"><div class="alert alert-warning">${esc(state.testReport?.message || 'Jalankan npm run test:report untuk menghasilkan laporan aktual.')}</div></div>`;
  }
  const { totals, suites, generatedAt, version } = state.testReport.report;
  return `
    <div class="toolbar">
      <div class="toolbar-left">
        <span class="badge badge-success">HASIL PENGUJIAN AKTUAL</span>
        <span class="mono" style="font-size:12px;color:var(--text-muted)">Versi: v${esc(version)} · Dihasilkan: ${esc(formatDateTime(generatedAt))}</span>
      </div>
      <button id="refresh-tests-btn" class="btn btn-secondary btn-sm">Muat Ulang Laporan</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-top"><span>Total Pengujian</span></div><div class="kpi-value">${totals.totalTests}</div><div class="kpi-foot"><span>Backend + Frontend</span></div></div>
      <div class="kpi-card"><div class="kpi-top"><span>Test Berhasil</span></div><div class="kpi-value" style="color:#0f766e">${totals.passedTests}</div><div class="kpi-foot"><span>Dilewati: ${totals.skippedTests}</span></div></div>
      <div class="kpi-card"><div class="kpi-top"><span>Test Gagal</span></div><div class="kpi-value" style="color:${totals.failedTests > 0 ? '#b91c1c' : 'var(--text-primary)'}">${totals.failedTests}</div><div class="kpi-foot"><span>${totals.failedTests === 0 ? 'Lulus Semua' : 'Ada Kegagalan'}</span></div></div>
      <div class="kpi-card"><div class="kpi-top"><span>Rata-rata Line Coverage</span></div><div class="kpi-value">${totals.averageLineCoveragePct}%</div><div class="kpi-foot"><span>Node.js v8 Coverage</span></div></div>
    </div>

    <div class="grid-2">
      ${suites
        .map(
          (s) => `
        <section class="card">
          <div class="card-header">
            <div><h3>${esc(s.name)}</h3><div class="card-subtitle">Runner: ${esc(s.runner)}</div></div>
            <span class="badge ${s.failed === 0 ? 'badge-success' : 'badge-danger'}">${s.passed}/${s.total} Lulus</span>
          </div>
          <div class="table-wrap" style="margin-bottom:12px"><table>
            <thead><tr><th>Metrik Coverage</th><th style="text-align:right">Persentase</th></tr></thead>
            <tbody>
              <tr><td>Lines</td><td class="mono" style="text-align:right;font-weight:600">${s.coverage.lines}%</td></tr>
              <tr><td>Branches</td><td class="mono" style="text-align:right;font-weight:600">${s.coverage.branches}%</td></tr>
              <tr><td>Functions</td><td class="mono" style="text-align:right;font-weight:600">${s.coverage.functions}%</td></tr>
            </tbody>
          </table></div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, s.coverage.lines)}%;background:#0f766e"></div></div>
        </section>`
        )
        .join('')}
    </div>
  `;
}

function renderCicdView() {
  const admin = isAdmin(state.user?.role);
  const stages = [
    ['1. Lint & Check', 'Validasi sintaks Node.js & SemVer'],
    ['2. Backend Tests', 'node --test & coverage'],
    ['3. Frontend Tests', 'node --test & coverage'],
    ['4. Upload Artifacts', 'Simpan laporan & coverage'],
    ['5. Deploy & Health', 'Rilis berversi & cek /api/health'],
    ['6. Auto Rollback', 'Aktif otomatis jika deploy gagal'],
  ];

  return `
    <div class="grid-2">
      <section class="card">
        <div class="card-header"><div><h2>Semantic Versioning (SemVer)</h2><div class="card-subtitle">Sumber: berkas VERSION &amp; package.json</div></div></div>
        <div style="display:flex;align-items:baseline;gap:12px;margin-bottom:12px">
          <span class="kpi-value mono">v${esc(state.versionInfo?.version || state.version)}</span>
          <span class="badge badge-success">${state.versionInfo?.semverValid ? 'SemVer Valid' : 'Cek Format'}</span>
        </div>
        <pre class="json-box">npm run version:patch   # 1.0.0 -> 1.0.1
npm run version:minor   # 1.0.0 -> 1.1.0
npm run version:major   # 1.0.0 -> 2.0.0</pre>
      </section>

      <section class="card">
        <div class="card-header"><div><h2>Mekanisme Rollback Deployment</h2><div class="card-subtitle">scripts/deploy.sh &amp; scripts/rollback.sh</div></div></div>
        ${state.feedback ? `<div class="alert alert-success" style="margin-bottom:10px">${esc(state.feedback)}</div>` : ''}
        <p style="font-size:13px;color:var(--text-secondary)">Jika health check <code>/api/health</code> gagal, <code>rollback.sh</code> otomatis mengembalikan symlink <code>current</code> ke rilis sehat sebelumnya.</p>
        <div style="display:flex;gap:8px;margin-top:12px">
          <input id="rb-target-ver" class="form-control mono" style="width:120px" value="1.0.0"/>
          <button id="rb-simulate-btn" class="btn btn-secondary btn-sm" ${admin ? '' : 'disabled'}>Catat Simulasi Rollback</button>
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-header"><div><h2>Alur CI/CD GitHub Actions</h2><div class="card-subtitle">.github/workflows/ci-cd.yml &amp; .github/workflows/release.yml</div></div></div>
      <div class="pipeline-steps">
        ${stages.map(([t, d]) => `<div class="pipeline-step"><strong>${t}</strong><span>${d}</span></div>`).join('')}
      </div>
    </section>

    <section class="card">
      <div class="card-header"><div><h2>Riwayat Deployment &amp; Rollback</h2></div><span class="badge badge-sim">SIMULASI</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Versi</th><th>Status</th><th>Oleh</th><th>Catatan</th><th>Waktu</th></tr></thead>
        <tbody>
          ${state.deployments.map((d) => `<tr><td class="mono">${esc(d.id)}</td><td class="mono" style="font-weight:600">v${esc(d.version)}</td><td><span class="badge ${d.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}">${esc(d.status)}</span></td><td>${esc(d.deployedBy)}</td><td>${esc(d.note)}</td><td style="font-size:12px">${esc(formatDateTime(d.timestamp))}</td></tr>`).join('')}
        </tbody>
      </table></div>
    </section>
  `;
}

function renderDocsView() {
  const endpoints = [
    ['GET', '/api/health', 'Publik', 'Health check server & versi SemVer'],
    ['POST', '/api/auth/login', 'Publik', 'Login pengguna & terbitkan JWT'],
    ['POST', '/api/auth/register', 'Publik', 'Registrasi akun baru (default AUDITOR)'],
    ['GET', '/api/dashboard/summary', 'JWT', 'Ringkasan KPI, tren TEU, dermaga & log'],
    ['GET', '/api/vessels', 'JWT', 'Daftar jadwal kapal (filter & cari)'],
    ['POST', '/api/vessels', 'ADMIN/OPERATOR', 'Tambah jadwal kapal baru'],
    ['PUT', '/api/vessels/:id', 'ADMIN/OPERATOR', 'Ubah status atau dermaga kapal'],
    ['DELETE', '/api/vessels/:id', 'ADMIN', 'Hapus data kapal simulasi'],
    ['GET', '/api/mock-insw/health', 'Publik', 'Status adapter Mock API INSW'],
    ['POST', '/api/mock-insw/submit', 'ADMIN/OPERATOR', 'Simulasi kirim dokumen PIB/PEB/RKSP/SPPB'],
    ['GET', '/api/mock-insw/status/:refId', 'JWT', 'Cek status referensi simulasi INSW'],
    ['GET', '/api/system/test-report', 'JWT', 'Laporan hasil pengujian & coverage aktual'],
  ];

  return `
    <section class="card">
      <div class="card-header">
        <div><h2>Dokumentasi REST API &amp; OpenAPI</h2><div class="card-subtitle">Backend terpisah di port 4000 (OpenAPI 3.0.3)</div></div>
        <a href="/api/docs" target="_blank" rel="noreferrer" class="btn btn-primary btn-sm" style="text-decoration:none">Buka Explorer API</a>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Metode</th><th>Endpoint</th><th>Otorisasi</th><th>Deskripsi</th></tr></thead>
        <tbody>
          ${endpoints.map(([m, p, a, d]) => `<tr><td><span class="badge mono ${m === 'GET' ? 'badge-info' : m === 'POST' ? 'badge-success' : m === 'PUT' ? 'badge-warning' : 'badge-danger'}">${m}</span></td><td class="mono">${p}</td><td class="mono" style="font-size:11.5px">${a}</td><td>${d}</td></tr>`).join('')}
        </tbody>
      </table></div>
    </section>
  `;
}

function renderApp() {
  const root = document.getElementById('app');
  if (!state.user) {
    root.innerHTML = renderLogin();
    bindLoginEvents();
    return;
  }

  const meta = PAGE_TITLES[state.activePage] || PAGE_TITLES.dashboard;
  let bodyHtml = '';
  if (state.activePage === 'dashboard') bodyHtml = renderDashboardView();
  else if (state.activePage === 'vessels') bodyHtml = renderVesselsView();
  else if (state.activePage === 'insw') bodyHtml = renderInswView();
  else if (state.activePage === 'tests') bodyHtml = renderTestReportView();
  else if (state.activePage === 'cicd') bodyHtml = renderCicdView();
  else if (state.activePage === 'docs') bodyHtml = renderDocsView();

  root.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-header">
          <div class="brand-mark">⚓</div>
          <div><div class="sidebar-title">PortOps Digital</div><div class="sidebar-subtitle">Prototype Pelabuhan</div></div>
        </div>
        <nav class="sidebar-nav">
          <div class="nav-section-label">Operasional</div>
          ${NAV_ITEMS.filter((i) => i.section === 'Operasi').map((i) => `<button id="nav-${i.id}" class="nav-item ${state.activePage === i.id ? 'active' : ''}" data-nav="${i.id}">${i.label}</button>`).join('')}
          <div class="nav-section-label">Rekayasa &amp; Kualitas</div>
          ${NAV_ITEMS.filter((i) => i.section === 'Rekayasa').map((i) => `<button id="nav-${i.id}" class="nav-item ${state.activePage === i.id ? 'active' : ''}" data-nav="${i.id}">${i.label}</button>`).join('')}
        </nav>
        <div class="sidebar-footer">
          <div class="user-chip">
            <div><div class="user-name">${esc(state.user.name)}</div><div class="user-role">${esc(state.user.role)}</div></div>
          </div>
          <button id="logout-btn" class="btn btn-ghost btn-sm" style="width:100%">Keluar</button>
          <div class="version-tag">v${esc(state.version)} (SemVer)</div>
        </div>
      </aside>
      <div class="main-area">
        ${renderBanner(true)}
        <header class="topbar">
          <div class="topbar-title"><h1>${esc(meta.title)}</h1><span>${esc(meta.subtitle)}</span></div>
          <div class="topbar-actions"><span class="badge badge-sim">SIMULASI</span><span class="badge badge-neutral mono">v${esc(state.version)}</span></div>
        </header>
        <main class="content">${bodyHtml}</main>
      </div>
    </div>
  `;
  bindAppEvents();
}

function bindLoginEvents() {
  document.querySelectorAll('[data-demo-email]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('login-email').value = btn.dataset.demoEmail;
      document.getElementById('login-password').value = btn.dataset.demoPass;
    });
  });

  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    state.error = '';
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.token);
      state.user = res.user;
      await navigateTo('dashboard');
    } catch (err) {
      state.error = err.message;
      renderApp();
    }
  });
}

function bindAppEvents() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => navigateTo(el.dataset.nav));
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    try { await apiRequest('/auth/logout', { method: 'POST' }); } catch {}
    setStoredToken(null);
    state.user = null;
    state.activePage = 'dashboard';
    state.feedback = '';
    state.error = '';
    renderApp();
  });

  document.getElementById('refresh-dashboard-btn')?.addEventListener('click', () => navigateTo('dashboard'));
  document.getElementById('refresh-tests-btn')?.addEventListener('click', () => navigateTo('tests'));

  // Vessels events
  document.getElementById('vessel-apply-filter')?.addEventListener('click', async () => {
    state.vesselSearch = document.getElementById('vessel-search-input').value;
    state.vesselFilter = document.getElementById('vessel-status-filter').value;
    await loadVessels();
    renderApp();
  });
  document.getElementById('add-vessel-btn')?.addEventListener('click', () => {
    state.showVesselModal = true;
    renderApp();
  });
  document.getElementById('close-vessel-modal')?.addEventListener('click', () => {
    state.showVesselModal = false;
    renderApp();
  });
  document.getElementById('cancel-vessel-modal')?.addEventListener('click', () => {
    state.showVesselModal = false;
    renderApp();
  });
  document.getElementById('create-vessel-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/vessels', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('v-name').value,
          imoNumber: document.getElementById('v-imo').value,
          flag: document.getElementById('v-flag').value,
          teuCapacity: Number(document.getElementById('v-teu').value),
          berthId: document.getElementById('v-berth').value || null,
          status: document.getElementById('v-status').value,
        }),
      });
      state.showVesselModal = false;
      state.feedback = 'Jadwal kapal simulasi berhasil ditambahkan.';
      state.error = '';
      await loadVessels();
    } catch (err) {
      state.error = err.message;
    }
    renderApp();
  });
  document.querySelectorAll('.vessel-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await apiRequest(`/vessels/${sel.dataset.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: sel.value }),
        });
        state.feedback = `Status kapal diperbarui menjadi ${sel.value}.`;
        await loadVessels();
      } catch (err) {
        state.error = err.message;
      }
      renderApp();
    });
  });
  document.querySelectorAll('.vessel-delete-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await apiRequest(`/vessels/${btn.dataset.id}`, { method: 'DELETE' });
        state.feedback = `Data kapal simulasi "${btn.dataset.name}" dihapus.`;
        await loadVessels();
      } catch (err) {
        state.error = err.message;
      }
      renderApp();
    });
  });

  // INSW Mock form
  document.getElementById('insw-mock-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      documentType: document.getElementById('insw-doc-type').value,
      documentNumber: document.getElementById('insw-doc-number').value,
      importerExporter: document.getElementById('insw-company').value,
      vesselName: document.getElementById('insw-vessel').value,
      containerCount: Number(document.getElementById('insw-containers').value),
      scenario: document.getElementById('insw-scenario').value,
    };
    try {
      const data = await apiRequest('/mock-insw/submit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      state.inswLastResponse = data;
    } catch (err) {
      state.inswLastResponse = err.payload || { error: err.message };
    }
    const logsRes = await apiRequest('/mock-insw/logs');
    state.inswLogs = logsRes.data || [];
    renderApp();
  });

  // Rollback simulation
  document.getElementById('rb-simulate-btn')?.addEventListener('click', async () => {
    const targetVersion = document.getElementById('rb-target-ver').value;
    try {
      await apiRequest('/system/deployments/simulate-rollback', {
        method: 'POST',
        body: JSON.stringify({ targetVersion, reason: 'Simulasi rollback dari dashboard ADMIN.' }),
      });
      state.feedback = `Simulasi rollback ke v${targetVersion} berhasil dicatat.`;
      const dep = await apiRequest('/system/deployments');
      state.deployments = dep.data || [];
    } catch (err) {
      state.error = err.message;
    }
    renderApp();
  });
}

async function loadVessels() {
  const qs = new URLSearchParams();
  if (state.vesselFilter !== 'SEMUA') qs.set('status', state.vesselFilter);
  if (state.vesselSearch.trim()) qs.set('search', state.vesselSearch.trim());
  const [vRes, bRes] = await Promise.all([
    apiRequest(`/vessels?${qs.toString()}`),
    apiRequest('/vessels/berths'),
  ]);
  state.vessels = vRes.data || [];
  state.berths = bRes.data || [];
}

async function navigateTo(pageId) {
  state.activePage = pageId;
  state.feedback = '';
  state.error = '';
  try {
    if (pageId === 'dashboard') {
      state.dashboard = await apiRequest('/dashboard/summary');
    } else if (pageId === 'vessels') {
      await loadVessels();
    } else if (pageId === 'insw') {
      const [h, l] = await Promise.all([apiRequest('/mock-insw/health'), apiRequest('/mock-insw/logs')]);
      state.inswHealth = h;
      state.inswLogs = l.data || [];
    } else if (pageId === 'tests') {
      state.testReport = await apiRequest('/system/test-report');
    } else if (pageId === 'cicd') {
      const [v, d] = await Promise.all([apiRequest('/system/version'), apiRequest('/system/deployments')]);
      state.versionInfo = v;
      state.deployments = d.data || [];
    }
  } catch (err) {
    state.error = err.message;
  }
  renderApp();
}

async function bootstrap() {
  try {
    const ver = await apiRequest('/system/version');
    if (ver.version) state.version = ver.version;
  } catch {}

  if (getStoredToken()) {
    try {
      const me = await apiRequest('/auth/me');
      state.user = me.user;
      await navigateTo('dashboard');
      return;
    } catch {
      setStoredToken(null);
    }
  }
  renderApp();
}

bootstrap();
