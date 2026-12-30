const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { validateVesselPayload, validateInswPayload } = require('../../src/utils/validators');
const { evaluateScenario, submitMockDocument } = require('../../src/services/inswMockService');
const { resetStore } = require('../../src/data/store');

describe('Unit Test: Validators & INSW Mock Service', () => {
  beforeEach(() => {
    resetStore();
  });

  it('validates correct vessel payload and rejects invalid fields', () => {
    assert.deepEqual(
      validateVesselPayload({
        name: 'KM Uji Laut',
        imoNumber: 'IMO1234567',
        flag: 'Indonesia',
        status: 'DIJADWALKAN',
        teuCapacity: 1200,
      }),
      []
    );
    const errs = validateVesselPayload({
      name: 'A',
      imoNumber: 'BAD-IMO',
      flag: '',
      status: 'UNKNOWN',
      teuCapacity: -5,
    });
    assert.equal(errs.length >= 4, true);
  });

  it('validates INSW mock payload and rejects incomplete input', () => {
    assert.deepEqual(
      validateInswPayload({
        documentType: 'PIB',
        documentNumber: 'PIB-2026-0001',
        importerExporter: 'PT Uji Coba',
        vesselName: 'KM Uji',
        scenario: 'NORMAL',
      }),
      []
    );
    const errs = validateInswPayload({
      documentType: 'XYZ',
      documentNumber: '12',
      importerExporter: 'A',
      vesselName: '',
      scenario: 'BROKEN',
    });
    assert.equal(errs.length, 5);
  });

  it('evaluates all four INSW mock scenarios correctly', () => {
    assert.equal(evaluateScenario('NORMAL').httpStatus, 201);
    assert.equal(evaluateScenario('NORMAL').status, 'DISETUJUI_SIMULASI');
    assert.equal(evaluateScenario('MANUAL_REVIEW').httpStatus, 202);
    assert.equal(evaluateScenario('MANUAL_REVIEW').customsLane, 'KUNING');
    assert.equal(evaluateScenario('VALIDATION_ERROR').httpStatus, 422);
    assert.equal(evaluateScenario('TIMEOUT').httpStatus, 504);
  });

  it('submitMockDocument always tags response as simulated', () => {
    const res = submitMockDocument(
      {
        documentType: 'PEB',
        documentNumber: 'PEB-2026-99100',
        importerExporter: 'PT Ekspor Nusantara',
        vesselName: 'MV Horizon',
        containerCount: 40,
        scenario: 'NORMAL',
      },
      'operator@pelabuhan.sim'
    );
    assert.equal(res.httpStatus, 201);
    assert.equal(res.body.isSimulated, true);
    assert.equal(res.body.dataSource, 'MOCK_INSW_LOKAL');
    assert.match(res.body.data.refId, /^INSW-SIM-/);
  });
});
