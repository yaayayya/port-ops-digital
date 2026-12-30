process.env.NODE_ENV = 'test';
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createAppServer } = require('../../src/app');
const { resetStore } = require('../../src/data/store');

let server;
let baseUrl;

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, body: json, text };
}

async function loginAs(email, password) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return res.body.token;
}

describe('Integration Test: PortOps Backend HTTP API', () => {
  before(async () => {
    server = createAppServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    resetStore();
  });

  it('GET /api/health returns OK, SemVer version, and inswConnected=false', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'OK');
    assert.equal(res.body.inswConnected, false);
    assert.equal(res.body.simulationMode, true);
    assert.match(res.body.version, /^\d+\.\d+\.\d+/);
  });

  it('GET /api/openapi.json & /api/docs serve API documentation', async () => {
    const spec = await api('/api/openapi.json');
    assert.equal(spec.status, 200);
    assert.equal(spec.body.openapi, '3.0.3');

    const docs = await api('/api/docs');
    assert.equal(docs.status, 200);
    assert.match(docs.text, /OpenAPI 3\.0\.3/);
  });

  it('Auth login succeeds with valid creds and rejects invalid creds', async () => {
    const ok = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@pelabuhan.sim', password: 'Admin123!' }),
    });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);
    assert.equal(ok.body.user.role, 'ADMIN');

    const bad = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@pelabuhan.sim', password: 'wrong' }),
    });
    assert.equal(bad.status, 401);
  });

  it('Register creates new AUDITOR user and rejects duplicate email', async () => {
    const res = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Peninjau Baru',
        email: 'baru@pelabuhan.sim',
        password: 'Password123!',
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'AUDITOR');

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplikat',
        email: 'baru@pelabuhan.sim',
        password: 'Password123!',
      }),
    });
    assert.equal(dup.status, 409);
  });

  it('Protected endpoints return 401 without JWT', async () => {
    const res = await api('/api/dashboard/summary');
    assert.equal(res.status, 401);
  });

  it('RBAC forbids AUDITOR from mutating vessels or submitting INSW mock docs', async () => {
    const token = await loginAs('auditor@pelabuhan.sim', 'Auditor123!');
    const vRes = await api('/api/vessels', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        name: 'KM Ditolak',
        imoNumber: 'IMO7777777',
        flag: 'Indonesia',
        status: 'DIJADWALKAN',
      }),
    });
    assert.equal(vRes.status, 403);

    const iRes = await api('/api/mock-insw/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        documentType: 'PIB',
        documentNumber: 'PIB-2026-11111',
        importerExporter: 'PT Audit',
        vesselName: 'KM Audit',
      }),
    });
    assert.equal(iRes.status, 403);
  });

  it('Dashboard summary returns simulated KPIs and throughput trend', async () => {
    const token = await loginAs('admin@pelabuhan.sim', 'Admin123!');
    const res = await api('/api/dashboard/summary', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.isSimulated, true);
    assert.ok(res.body.kpis.totalVessels > 0);
    assert.ok(res.body.throughputTrend.length > 0);
  });

  it('Vessels CRUD workflow enforces RBAC between OPERATOR and ADMIN', async () => {
    const opToken = await loginAs('operator@pelabuhan.sim', 'Operator123!');
    const adminToken = await loginAs('admin@pelabuhan.sim', 'Admin123!');

    const created = await api('/api/vessels', {
      method: 'POST',
      headers: { Authorization: `Bearer ${opToken}` },
      body: JSON.stringify({
        name: 'KM Integrasi Uji',
        imoNumber: 'IMO9998887',
        flag: 'Indonesia',
        teuCapacity: 1100,
        berthId: 'BR-04',
        status: 'SANDAR',
      }),
    });
    assert.equal(created.status, 201);
    const id = created.body.data.id;

    const search = await api('/api/vessels?search=Integrasi', {
      headers: { Authorization: `Bearer ${opToken}` },
    });
    assert.equal(search.status, 200);
    assert.equal(search.body.data.some((v) => v.id === id), true);

    const updated = await api(`/api/vessels/${id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${opToken}` },
      body: JSON.stringify({ status: 'BERANGKAT' }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.status, 'BERANGKAT');

    const delDenied = await api(`/api/vessels/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${opToken}` },
    });
    assert.equal(delDenied.status, 403);

    const delOk = await api(`/api/vessels/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delOk.status, 200);
  });

  it('Mock INSW API supports NORMAL, status lookup, and TIMEOUT scenarios', async () => {
    const health = await api('/api/mock-insw/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.connectedToOfficialInsw, false);

    const opToken = await loginAs('operator@pelabuhan.sim', 'Operator123!');
    const submitOk = await api('/api/mock-insw/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${opToken}` },
      body: JSON.stringify({
        documentType: 'PIB',
        documentNumber: 'PIB-2026-55501',
        importerExporter: 'PT Simulasi Jaya',
        vesselName: 'KM Nusantara Express',
        containerCount: 55,
        scenario: 'NORMAL',
      }),
    });
    assert.equal(submitOk.status, 201);
    const refId = submitOk.body.data.refId;

    const statusRes = await api(`/api/mock-insw/status/${refId}`, {
      headers: { Authorization: `Bearer ${opToken}` },
    });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.status, 'DISETUJUI_SIMULASI');

    const timeoutRes = await api('/api/mock-insw/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${opToken}` },
      body: JSON.stringify({
        documentType: 'RKSP',
        documentNumber: 'RKSP-2026-00012',
        importerExporter: 'PT Timeout Uji',
        vesselName: 'KM Uji',
        scenario: 'TIMEOUT',
      }),
    });
    assert.equal(timeoutRes.status, 504);
  });

  it('System version, users list, and rollback simulation endpoints work', async () => {
    const ver = await api('/api/system/version');
    assert.equal(ver.status, 200);
    assert.equal(ver.body.semverValid, true);

    const adminToken = await loginAs('admin@pelabuhan.sim', 'Admin123!');
    const rb = await api('/api/system/deployments/simulate-rollback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ targetVersion: '1.0.0', reason: 'Uji integrasi' }),
    });
    assert.equal(rb.status, 201);
    assert.equal(rb.body.data.status, 'ROLLED_BACK_SIMULATION');

    const users = await api('/api/auth/users', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(users.status, 200);
    assert.ok(users.body.data.length >= 3);
  });
});
