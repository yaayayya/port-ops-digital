const { getStore, persist, addAuditLog } = require('../data/store');
const { validateInswPayload } = require('../utils/validators');

function generateRefId() {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = String(Math.floor(Math.random() * 9000) + 1000);
  return `INSW-SIM-${datePart}-${rand}`;
}

function evaluateScenario(scenario) {
  switch (scenario) {
    case 'MANUAL_REVIEW':
      return {
        httpStatus: 202,
        status: 'MENUNGGU_VERIFIKASI',
        customsLane: 'KUNING',
        message:
          'Simulasi: Dokumen diterima namun memerlukan verifikasi manual (jalur kuning) sebelum SPPB simulasi diterbitkan.',
      };
    case 'VALIDATION_ERROR':
      return {
        httpStatus: 422,
        status: 'DITOLAK_SIMULASI',
        customsLane: 'MERAH',
        message:
          'Simulasi: Dokumen ditolak oleh validator skema Mock API INSW (HS Code atau manifest tidak sesuai contoh).',
      };
    case 'TIMEOUT':
      return {
        httpStatus: 504,
        status: 'GATEWAY_TIMEOUT_SIMULASI',
        customsLane: null,
        message:
          'Simulasi: Koneksi ke Mock API INSW mengalami timeout (504) untuk menguji ketahanan integrasi.',
      };
    case 'NORMAL':
    default:
      return {
        httpStatus: 201,
        status: 'DISETUJUI_SIMULASI',
        customsLane: 'HIJAU',
        message:
          'Simulasi: Dokumen berhasil divalidasi oleh Mock API INSW. Status jalur hijau dan SPPB simulasi diterbitkan.',
      };
  }
}

function submitMockDocument(payload, actorEmail) {
  const errors = validateInswPayload(payload);
  if (errors.length > 0) {
    return {
      httpStatus: 400,
      body: {
        error: 'VALIDATION_ERROR',
        message: 'Data dokumen simulasi INSW tidak valid.',
        details: errors,
        isSimulated: true,
        dataSource: 'MOCK_INSW_LOKAL',
      },
    };
  }

  const scenario = payload.scenario || 'NORMAL';
  const outcome = evaluateScenario(scenario);
  const refId = generateRefId();
  const timestamp = new Date().toISOString();

  const record = {
    refId,
    documentType: payload.documentType,
    documentNumber: String(payload.documentNumber).trim(),
    importerExporter: String(payload.importerExporter).trim(),
    vesselName: String(payload.vesselName).trim(),
    containerCount: Number(payload.containerCount) || 0,
    scenario,
    status: outcome.status,
    customsLane: outcome.customsLane,
    message: outcome.message,
    submittedBy: actorEmail || 'anonymous',
    submittedAt: timestamp,
    processedAt: new Date().toISOString(),
    isSimulated: true,
    dataSource: 'MOCK_INSW_LOKAL',
    disclaimer:
      'Respon ini dihasilkan oleh Mock API lokal untuk keperluan prototype, bukan dari sistem resmi INSW.',
  };

  const store = getStore();
  store.inswSubmissions.unshift(record);
  persist();

  addAuditLog(
    'INSW_MOCK_SUBMIT',
    actorEmail,
    `Simulasi kirim ${record.documentType} ${record.documentNumber} (${scenario}) -> ${record.status}`
  );

  return {
    httpStatus: outcome.httpStatus,
    body: {
      isSimulated: true,
      dataSource: 'MOCK_INSW_LOKAL',
      data: record,
    },
  };
}

function getSubmissionByRef(refId) {
  const store = getStore();
  return store.inswSubmissions.find((item) => item.refId === refId) || null;
}

function listSubmissions() {
  const store = getStore();
  return store.inswSubmissions;
}

module.exports = {
  generateRefId,
  evaluateScenario,
  submitMockDocument,
  getSubmissionByRef,
  listSubmissions,
};
