const ALLOWED_VESSEL_STATUSES = [
  'DIJADWALKAN',
  'LABUH',
  'SANDAR',
  'BONGKAR_MUAT',
  'BERANGKAT',
];

const ALLOWED_INSW_DOC_TYPES = ['PIB', 'PEB', 'RKSP', 'SPPB'];

const ALLOWED_INSW_SCENARIOS = [
  'NORMAL',
  'MANUAL_REVIEW',
  'VALIDATION_ERROR',
  'TIMEOUT',
];

function validateVesselPayload(payload, isUpdate = false) {
  const errors = [];
  if (!isUpdate || payload.name !== undefined) {
    if (!payload.name || typeof payload.name !== 'string' || payload.name.trim().length < 2) {
      errors.push('Nama kapal wajib diisi (minimal 2 karakter).');
    }
  }
  if (!isUpdate || payload.imoNumber !== undefined) {
    if (!payload.imoNumber || !/^IMO\d{7}$/i.test(String(payload.imoNumber).trim())) {
      errors.push('Nomor IMO wajib berformat IMO diikuti 7 digit (contoh: IMO9234567).');
    }
  }
  if (!isUpdate || payload.flag !== undefined) {
    if (!payload.flag || typeof payload.flag !== 'string' || payload.flag.trim().length < 2) {
      errors.push('Bendera/negara kapal wajib diisi.');
    }
  }
  if (!isUpdate || payload.status !== undefined) {
    if (!ALLOWED_VESSEL_STATUSES.includes(payload.status)) {
      errors.push(`Status kapal tidak valid. Pilihan: ${ALLOWED_VESSEL_STATUSES.join(', ')}.`);
    }
  }
  if (payload.teuCapacity !== undefined) {
    const teu = Number(payload.teuCapacity);
    if (!Number.isFinite(teu) || teu < 0) {
      errors.push('Kapasitas TEU harus berupa angka positif atau nol.');
    }
  }
  return errors;
}

function validateInswPayload(payload) {
  const errors = [];
  if (!payload.documentType || !ALLOWED_INSW_DOC_TYPES.includes(payload.documentType)) {
    errors.push(`Jenis dokumen INSW tidak valid. Pilihan: ${ALLOWED_INSW_DOC_TYPES.join(', ')}.`);
  }
  if (!payload.documentNumber || String(payload.documentNumber).trim().length < 5) {
    errors.push('Nomor dokumen wajib diisi (minimal 5 karakter).');
  }
  if (!payload.importerExporter || String(payload.importerExporter).trim().length < 3) {
    errors.push('Nama importir/eksportir wajib diisi.');
  }
  if (!payload.vesselName || String(payload.vesselName).trim().length < 2) {
    errors.push('Nama kapal wajib diisi.');
  }
  if (payload.scenario !== undefined && !ALLOWED_INSW_SCENARIOS.includes(payload.scenario)) {
    errors.push(`Skenario simulasi tidak valid. Pilihan: ${ALLOWED_INSW_SCENARIOS.join(', ')}.`);
  }
  return errors;
}

module.exports = {
  ALLOWED_VESSEL_STATUSES,
  ALLOWED_INSW_DOC_TYPES,
  ALLOWED_INSW_SCENARIOS,
  validateVesselPayload,
  validateInswPayload,
};
