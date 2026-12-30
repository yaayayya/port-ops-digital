import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canMutateOperations,
  formatDateTime,
  formatNumber,
  getInswStatusBadge,
  getVesselStatusBadge,
  isAdmin,
} from '../src/utils/format.js';
import { apiRequest, getStoredToken, setStoredToken } from '../src/api/client.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('Unit & Integration Test: Frontend Utils & API Client', () => {
  it('formats numbers and dates safely', () => {
    assert.equal(formatNumber(12500), '12.500');
    assert.equal(formatNumber('invalid'), '0');
    assert.equal(formatDateTime(null), '-');
    assert.notEqual(formatDateTime('2026-12-26T10:00:00.000Z'), '-');
  });

  it('maps vessel status badges accurately', () => {
    assert.equal(getVesselStatusBadge('BONGKAR_MUAT').label, 'Bongkar Muat');
    assert.equal(getVesselStatusBadge('LABUH').className, 'badge-warning');
    assert.equal(getVesselStatusBadge('SANDAR').className, 'badge-success');
    assert.equal(getVesselStatusBadge('UNKNOWN').className, 'badge-neutral');
  });

  it('maps INSW simulation status badges accurately', () => {
    assert.equal(getInswStatusBadge('DISETUJUI_SIMULASI').className, 'badge-success');
    assert.equal(getInswStatusBadge('MENUNGGU_VERIFIKASI').className, 'badge-warning');
    assert.equal(getInswStatusBadge('GATEWAY_TIMEOUT_SIMULASI').className, 'badge-danger');
  });

  it('checks RBAC UI permissions correctly', () => {
    assert.equal(canMutateOperations('ADMIN'), true);
    assert.equal(canMutateOperations('OPERATOR'), true);
    assert.equal(canMutateOperations('AUDITOR'), false);
    assert.equal(isAdmin('ADMIN'), true);
    assert.equal(isAdmin('OPERATOR'), false);
  });

  it('stores, retrieves, and clears JWT tokens in storage', () => {
    const store = createMemoryStorage();
    assert.equal(getStoredToken(store), null);
    setStoredToken('abc.def.ghi', store);
    assert.equal(getStoredToken(store), 'abc.def.ghi');
    setStoredToken(null, store);
    assert.equal(getStoredToken(store), null);
  });

  it('apiRequest attaches Authorization header and parses JSON responses', async () => {
    const store = createMemoryStorage();
    store.setItem('portops_token', 'jwt-demo');
    globalThis.localStorage = store;

    let capturedHeaders = null;
    const fakeFetch = async (_url, opts) => {
      capturedHeaders = opts.headers;
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: 'OK', isSimulated: true }),
      };
    };

    const res = await apiRequest('/health', {}, fakeFetch);
    assert.equal(res.status, 'OK');
    assert.equal(capturedHeaders.Authorization, 'Bearer jwt-demo');

    const failFetch = async () => ({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Akses ditolak' }),
    });
    await assert.rejects(() => apiRequest('/auth/users', {}, failFetch), /Akses ditolak/);
  });
});
