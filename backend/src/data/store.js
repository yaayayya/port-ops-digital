const fs = require('node:fs');
const path = require('node:path');
const config = require('../config');
const { hashPassword } = require('../utils/crypto');

function buildSeedState() {
  const hash = (pw) => hashPassword(pw);

  return {
    meta: {
      isSimulated: true,
      dataSource: 'SIMULASI_LOKAL',
      notice: config.simulationNotice,
    },
    users: [
      {
        id: 'usr-admin-01',
        name: 'Budi Santoso',
        email: 'admin@pelabuhan.sim',
        passwordHash: hash('Admin123!'),
        role: 'ADMIN',
        department: 'Operasi & Sistem TI',
        isSimulated: true,
        createdAt: '2026-12-01T08:00:00.000Z',
      },
      {
        id: 'usr-op-01',
        name: 'Rina Wijaya',
        email: 'operator@pelabuhan.sim',
        passwordHash: hash('Operator123!'),
        role: 'OPERATOR',
        department: 'Pengendali Dermaga',
        isSimulated: true,
        createdAt: '2026-12-02T09:15:00.000Z',
      },
      {
        id: 'usr-aud-01',
        name: 'Hendra Kusuma',
        email: 'auditor@pelabuhan.sim',
        passwordHash: hash('Auditor123!'),
        role: 'AUDITOR',
        department: 'Audit & Kepatuhan',
        isSimulated: true,
        createdAt: '2026-12-03T10:30:00.000Z',
      },
    ],
    berths: [
      {
        id: 'BR-01',
        name: 'Dermaga Nusantara 1',
        terminal: 'Terminal Petikemas A',
        lengthMeters: 350,
        maxDraftMeters: 14.5,
        status: 'TERISI',
        assignedVesselId: 'vsl-001',
        utilizationPct: 88,
        isSimulated: true,
      },
      {
        id: 'BR-02',
        name: 'Dermaga Nusantara 2',
        terminal: 'Terminal Petikemas A',
        lengthMeters: 320,
        maxDraftMeters: 13.0,
        status: 'TERISI',
        assignedVesselId: 'vsl-002',
        utilizationPct: 76,
        isSimulated: true,
      },
      {
        id: 'BR-03',
        name: 'Dermaga Samudera 1',
        terminal: 'Terminal Petikemas B',
        lengthMeters: 400,
        maxDraftMeters: 16.0,
        status: 'TERISI',
        assignedVesselId: 'vsl-003',
        utilizationPct: 92,
        isSimulated: true,
      },
      {
        id: 'BR-04',
        name: 'Dermaga Samudera 2',
        terminal: 'Terminal Petikemas B',
        lengthMeters: 300,
        maxDraftMeters: 12.5,
        status: 'KOSONG',
        assignedVesselId: null,
        utilizationPct: 18,
        isSimulated: true,
      },
      {
        id: 'BR-05',
        name: 'Dermaga Curah Timur',
        terminal: 'Terminal Multipurpose',
        lengthMeters: 280,
        maxDraftMeters: 11.0,
        status: 'PERAWATAN',
        assignedVesselId: null,
        utilizationPct: 0,
        isSimulated: true,
      },
    ],
    vessels: [
      {
        id: 'vsl-001',
        name: 'KM Nusantara Express',
        imoNumber: 'IMO9412001',
        flag: 'Indonesia',
        cargoType: 'Petikemas',
        teuCapacity: 2450,
        berthId: 'BR-01',
        status: 'BONGKAR_MUAT',
        eta: '2026-12-26T05:00:00.000Z',
        etd: '2026-12-27T14:00:00.000Z',
        inswRefId: 'INSW-SIM-20261226-001',
        isSimulated: true,
        updatedAt: '2026-12-26T09:10:00.000Z',
      },
      {
        id: 'vsl-002',
        name: 'MV Meratus Jaya',
        imoNumber: 'IMO9523104',
        flag: 'Indonesia',
        cargoType: 'Petikemas',
        teuCapacity: 1800,
        berthId: 'BR-02',
        status: 'SANDAR',
        eta: '2026-12-26T07:30:00.000Z',
        etd: '2026-12-27T20:00:00.000Z',
        inswRefId: 'INSW-SIM-20261226-002',
        isSimulated: true,
        updatedAt: '2026-12-26T10:00:00.000Z',
      },
      {
        id: 'vsl-003',
        name: 'MV Pacific Horizon',
        imoNumber: 'IMO9634219',
        flag: 'Singapura',
        cargoType: 'Petikemas',
        teuCapacity: 4200,
        berthId: 'BR-03',
        status: 'BONGKAR_MUAT',
        eta: '2026-12-25T22:00:00.000Z',
        etd: '2026-12-27T06:00:00.000Z',
        inswRefId: 'INSW-SIM-20261225-009',
        isSimulated: true,
        updatedAt: '2026-12-26T11:20:00.000Z',
      },
      {
        id: 'vsl-004',
        name: 'KM Garuda Bahari',
        imoNumber: 'IMO9388442',
        flag: 'Indonesia',
        cargoType: 'General Cargo',
        teuCapacity: 950,
        berthId: null,
        status: 'LABUH',
        eta: '2026-12-26T12:00:00.000Z',
        etd: '2026-12-28T04:00:00.000Z',
        inswRefId: null,
        isSimulated: true,
        updatedAt: '2026-12-26T12:05:00.000Z',
      },
      {
        id: 'vsl-005',
        name: 'MV East Asia Star',
        imoNumber: 'IMO9711880',
        flag: 'Panama',
        cargoType: 'Petikemas',
        teuCapacity: 3100,
        berthId: null,
        status: 'DIJADWALKAN',
        eta: '2026-12-27T08:00:00.000Z',
        etd: '2026-12-28T22:00:00.000Z',
        inswRefId: null,
        isSimulated: true,
        updatedAt: '2026-12-26T08:00:00.000Z',
      },
      {
        id: 'vsl-006',
        name: 'KM Selat Makmur',
        imoNumber: 'IMO9299015',
        flag: 'Indonesia',
        cargoType: 'Petikemas',
        teuCapacity: 1350,
        berthId: null,
        status: 'BERANGKAT',
        eta: '2026-12-24T10:00:00.000Z',
        etd: '2026-12-26T04:00:00.000Z',
        inswRefId: 'INSW-SIM-20261224-004',
        isSimulated: true,
        updatedAt: '2026-12-26T04:30:00.000Z',
      },
    ],
    throughputTrend: [
      { day: 'Sen', inboundTeu: 1420, outboundTeu: 1180, isSimulated: true },
      { day: 'Sel', inboundTeu: 1650, outboundTeu: 1390, isSimulated: true },
      { day: 'Rab', inboundTeu: 1580, outboundTeu: 1440, isSimulated: true },
      { day: 'Kam', inboundTeu: 1890, outboundTeu: 1610, isSimulated: true },
      { day: 'Jum', inboundTeu: 2120, outboundTeu: 1750, isSimulated: true },
      { day: 'Sab', inboundTeu: 1940, outboundTeu: 1590, isSimulated: true },
    ],
    inswSubmissions: [
      {
        refId: 'INSW-SIM-20261226-001',
        documentType: 'PIB',
        documentNumber: 'PIB-2026-120041',
        importerExporter: 'PT Maritim Sejahtera',
        vesselName: 'KM Nusantara Express',
        containerCount: 142,
        scenario: 'NORMAL',
        status: 'DISETUJUI_SIMULASI',
        customsLane: 'HIJAU',
        message: 'Dokumen simulasi divalidasi oleh Mock API INSW. SPPB simulasi diterbitkan.',
        submittedBy: 'operator@pelabuhan.sim',
        submittedAt: '2026-12-26T08:15:00.000Z',
        processedAt: '2026-12-26T08:15:01.000Z',
        isSimulated: true,
        dataSource: 'MOCK_INSW_LOKAL',
      },
      {
        refId: 'INSW-SIM-20261226-002',
        documentType: 'RKSP',
        documentNumber: 'RKSP-2026-09812',
        importerExporter: 'PT Logistik Nusantara',
        vesselName: 'MV Meratus Jaya',
        containerCount: 88,
        scenario: 'MANUAL_REVIEW',
        status: 'MENUNGGU_VERIFIKASI',
        customsLane: 'KUNING',
        message: 'Dokumen simulasi memerlukan pemeriksaan dokumen tambahan (jalur kuning).',
        submittedBy: 'operator@pelabuhan.sim',
        submittedAt: '2026-12-26T09:40:00.000Z',
        processedAt: '2026-12-26T09:40:01.000Z',
        isSimulated: true,
        dataSource: 'MOCK_INSW_LOKAL',
      },
      {
        refId: 'INSW-SIM-20261225-009',
        documentType: 'PEB',
        documentNumber: 'PEB-2026-33108',
        importerExporter: 'PT Ekspor Samudera',
        vesselName: 'MV Pacific Horizon',
        containerCount: 210,
        scenario: 'NORMAL',
        status: 'DISETUJUI_SIMULASI',
        customsLane: 'HIJAU',
        message: 'Dokumen ekspor simulasi disetujui oleh Mock API INSW.',
        submittedBy: 'admin@pelabuhan.sim',
        submittedAt: '2026-12-25T23:05:00.000Z',
        processedAt: '2026-12-25T23:05:01.000Z',
        isSimulated: true,
        dataSource: 'MOCK_INSW_LOKAL',
      },
    ],
    deployments: [
      {
        id: 'dep-001',
        version: '1.0.0',
        environment: 'local-prototype',
        status: 'ACTIVE',
        previousVersion: null,
        deployedBy: 'github-actions (simulasi)',
        note: 'Rilis awal prototype Transformasi Digital Sistem Operasional Pelabuhan.',
        timestamp: '2026-12-26T06:00:00.000Z',
        isSimulated: true,
      },
    ],
    auditLogs: [
      {
        id: 'log-001',
        action: 'SYSTEM_INIT',
        actor: 'system',
        detail: 'Data simulasi operasional pelabuhan dimuat secara lokal.',
        timestamp: '2026-12-26T06:00:00.000Z',
        isSimulated: true,
      },
      {
        id: 'log-002',
        action: 'INSW_MOCK_SUBMIT',
        actor: 'operator@pelabuhan.sim',
        detail: 'Mengirim dokumen simulasi PIB-2026-120041 ke Mock API INSW (NORMAL).',
        timestamp: '2026-12-26T08:15:00.000Z',
        isSimulated: true,
      },
    ],
  };
}

let state = null;

function initStore() {
  if (config.persistStore && fs.existsSync(config.storeFilePath)) {
    try {
      const raw = fs.readFileSync(config.storeFilePath, 'utf8');
      state = JSON.parse(raw);
      return state;
    } catch {
      state = buildSeedState();
      persist();
      return state;
    }
  }
  state = buildSeedState();
  if (config.persistStore) {
    persist();
  }
  return state;
}

function persist() {
  if (!config.persistStore || !state) return;
  const dir = path.dirname(config.storeFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(config.storeFilePath, JSON.stringify(state, null, 2));
}

function getStore() {
  if (!state) {
    initStore();
  }
  return state;
}

function resetStore() {
  state = buildSeedState();
  if (config.persistStore) {
    persist();
  }
  return state;
}

function addAuditLog(action, actor, detail) {
  const store = getStore();
  const entry = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action,
    actor: actor || 'anonymous',
    detail,
    timestamp: new Date().toISOString(),
    isSimulated: true,
  };
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 100) {
    store.auditLogs = store.auditLogs.slice(0, 100);
  }
  persist();
  return entry;
}

module.exports = {
  getStore,
  resetStore,
  persist,
  addAuditLog,
  buildSeedState,
};
