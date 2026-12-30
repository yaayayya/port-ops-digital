const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const config = require('./config');
const openApiSpec = require('./docs/openapi.json');
const { getStore, persist, addAuditLog } = require('./data/store');
const { hashPassword, verifyPassword } = require('./utils/crypto');
const { signToken, authenticateUser, authorizeRole } = require('./middleware/auth');
const { validateVesselPayload } = require('./utils/validators');
const { isValidSemver, parseSemver } = require('./utils/semver');
const {
  submitMockDocument,
  getSubmissionByRef,
  listSubmissions,
} = require('./services/inswMockService');

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': config.corsOrigin === '*' ? '*' : config.corsOrigin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'X-App-Version': config.version,
    'X-Simulation-Mode': String(config.simulationMode),
  });
  res.end(body);
}

function sendHtml(res, statusCode, html) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    'X-App-Version': config.version,
    'X-Simulation-Mode': String(config.simulationMode),
  });
  res.end(html);
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        const err = new Error('Format JSON pada request body tidak valid.');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function renderDocsHtml() {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Dokumentasi API — PortOps Digital v${config.version}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #f4f6f9; color: #0f172a; }
    header { background: #0f172a; color: #fff; padding: 20px 32px; }
    header p { color: #cbd5e1; margin: 6px 0 0; font-size: 13px; }
    .banner { background: #fffbeb; border-bottom: 1px solid #fcd34d; color: #92400e; padding: 10px 32px; font-size: 13px; }
    main { max-width: 980px; margin: 24px auto; padding: 0 20px 40px; }
    .endpoint { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 18px; margin-bottom: 12px; }
    .method { display: inline-block; font-family: monospace; font-weight: 700; font-size: 12px; padding: 3px 8px; border-radius: 4px; margin-right: 8px; }
    .GET { background: #dbeafe; color: #1d4ed8; }
    .POST { background: #ccfbf1; color: #0f766e; }
    .PUT { background: #fef3c7; color: #b45309; }
    .DELETE { background: #fee2e2; color: #b91c1c; }
    .path { font-family: monospace; font-weight: 600; }
    .tag { float: right; font-size: 11px; color: #64748b; background: #f1f5f9; padding: 2px 8px; border-radius: 99px; }
    .desc { color: #475569; font-size: 13.5px; margin-top: 6px; }
    a { color: #0284c7; }
  </style>
</head>
<body>
  <header>
    <h1 style="margin:0;font-size:20px;">PortOps Digital — OpenAPI 3.0.3 (v${config.version})</h1>
    <p>Spesifikasi JSON mentah: <a href="/api/openapi.json" style="color:#7dd3fc;">/api/openapi.json</a></p>
  </header>
  <div class="banner"><strong>MODE SIMULASI:</strong> Endpoint <code>/api/mock-insw/*</code> adalah Mock API lokal (bukan sistem resmi INSW).</div>
  <main id="list">Memuat spesifikasi OpenAPI...</main>
  <script>
    fetch('/api/openapi.json').then(r => r.json()).then(spec => {
      const container = document.getElementById('list');
      container.innerHTML = '';
      Object.entries(spec.paths).forEach(([p, methods]) => {
        Object.entries(methods).forEach(([m, info]) => {
          const div = document.createElement('div');
          div.className = 'endpoint';
          div.innerHTML = '<span class="tag">' + ((info.tags && info.tags[0]) || 'API') + '</span>' +
            '<span class="method ' + m.toUpperCase() + '">' + m.toUpperCase() + '</span>' +
            '<span class="path">' + p + '</span>' +
            '<div class="desc">' + (info.summary || '') + '</div>';
          container.appendChild(div);
        });
      });
    });
  </script>
</body>
</html>`;
}

async function handleRequest(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
    return res.end();
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
  const method = req.method || 'GET';

  try {
    // Root
    if (method === 'GET' && pathname === '/') {
      return sendJson(res, 200, {
        service: 'PortOps Digital Backend API',
        version: config.version,
        simulationMode: config.simulationMode,
        notice: config.simulationNotice,
        docsUrl: '/api/docs',
        healthUrl: '/api/health',
      });
    }

    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        status: 'OK',
        service: 'port-ops-backend',
        version: config.version,
        simulationMode: config.simulationMode,
        inswConnected: false,
        timestamp: new Date().toISOString(),
      });
    }

    // OpenAPI Docs
    if (method === 'GET' && pathname === '/api/openapi.json') {
      return sendJson(res, 200, {
        ...openApiSpec,
        info: { ...openApiSpec.info, version: config.version },
      });
    }
    if (method === 'GET' && pathname === '/api/docs') {
      return sendHtml(res, 200, renderDocsHtml());
    }

    // Public System Version
    if (method === 'GET' && pathname === '/api/system/version') {
      const version = config.version;
      const parsed = isValidSemver(version) ? parseSemver(version) : null;
      return sendJson(res, 200, {
        version,
        semverValid: Boolean(parsed),
        parsed,
        strategy: 'Semantic Versioning (MAJOR.MINOR.PATCH)',
        simulationMode: config.simulationMode,
        environment: config.nodeEnv,
      });
    }

    // Public Mock INSW health
    if (method === 'GET' && pathname === '/api/mock-insw/health') {
      return sendJson(res, 200, {
        service: 'INSW Mock API Adapter',
        status: 'SIMULATION_READY',
        connectedToOfficialInsw: false,
        isSimulated: true,
        reason:
          'Kredensial dan dokumentasi API resmi Indonesia National Single Window (INSW) belum tersedia. Menggunakan Mock API lokal untuk prototype.',
        supportedScenarios: ['NORMAL', 'MANUAL_REVIEW', 'VALIDATION_ERROR', 'TIMEOUT'],
        timestamp: new Date().toISOString(),
      });
    }

    // Auth Login
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await parseJsonBody(req);
      const { email, password } = body;
      if (!email || !password) {
        return sendJson(res, 400, {
          error: 'VALIDATION_ERROR',
          message: 'Email dan kata sandi wajib diisi.',
        });
      }
      const store = getStore();
      const user = store.users.find(
        (u) => u.email.toLowerCase() === String(email).trim().toLowerCase()
      );
      if (!user || !verifyPassword(String(password), user.passwordHash)) {
        return sendJson(res, 401, {
          error: 'INVALID_CREDENTIALS',
          message: 'Email atau kata sandi tidak sesuai.',
        });
      }
      const token = signToken(user);
      addAuditLog('USER_LOGIN', user.email, `Login berhasil dengan peran ${user.role}.`);
      return sendJson(res, 200, {
        token,
        isSimulated: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
        },
      });
    }

    // Auth Register
    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await parseJsonBody(req);
      const { name, email, password, department } = body;
      if (!name || !email || !password) {
        return sendJson(res, 400, {
          error: 'VALIDATION_ERROR',
          message: 'Nama, email, dan kata sandi wajib diisi.',
        });
      }
      if (String(password).length < 6) {
        return sendJson(res, 400, {
          error: 'VALIDATION_ERROR',
          message: 'Kata sandi minimal 6 karakter.',
        });
      }
      const store = getStore();
      const normalizedEmail = String(email).trim().toLowerCase();
      if (store.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return sendJson(res, 409, {
          error: 'EMAIL_EXISTS',
          message: 'Email sudah terdaftar.',
        });
      }
      const newUser = {
        id: `usr-${Date.now()}`,
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash: hashPassword(String(password)),
        role: 'AUDITOR',
        department: department ? String(department).trim() : 'Tamu / Peninjau',
        isSimulated: true,
        createdAt: new Date().toISOString(),
      };
      store.users.push(newUser);
      persist();
      addAuditLog('USER_REGISTER', newUser.email, 'Registrasi akun baru dengan peran default AUDITOR.');
      const token = signToken(newUser);
      return sendJson(res, 201, {
        token,
        isSimulated: true,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          department: newUser.department,
        },
      });
    }

    // All routes below require JWT auth
    const auth = authenticateUser(req);
    if (!auth.ok) return sendJson(res, auth.status, auth.body);
    const user = auth.user;

    if (method === 'GET' && pathname === '/api/auth/me') {
      return sendJson(res, 200, { user, isSimulated: true });
    }
    if (method === 'POST' && pathname === '/api/auth/logout') {
      addAuditLog('USER_LOGOUT', user.email, 'Pengguna keluar dari sesi.');
      return sendJson(res, 200, { message: 'Berhasil keluar dari sesi.' });
    }
    if (method === 'GET' && pathname === '/api/auth/users') {
      const rbac = authorizeRole(user, 'ADMIN');
      if (!rbac.ok) return sendJson(res, rbac.status, rbac.body);
      const users = getStore().users.map(({ passwordHash, ...rest }) => rest);
      return sendJson(res, 200, { isSimulated: true, data: users });
    }

    // Dashboard Summary
    if (method === 'GET' && pathname === '/api/dashboard/summary') {
      const store = getStore();
      const { vessels, berths, inswSubmissions: insw } = store;
      const berthedCount = vessels.filter(
        (v) => v.status === 'SANDAR' || v.status === 'BONGKAR_MUAT'
      ).length;
      const waitingCount = vessels.filter((v) => v.status === 'LABUH').length;
      const activeBerths = berths.filter((b) => b.status !== 'PERAWATAN');
      const occupiedBerths = berths.filter((b) => b.status === 'TERISI').length;
      const avgUtilization =
        activeBerths.length > 0
          ? Math.round(
              activeBerths.reduce((acc, b) => acc + b.utilizationPct, 0) / activeBerths.length
            )
          : 0;
      const totalTeu = vessels
        .filter((v) => v.status !== 'BERANGKAT')
        .reduce((acc, v) => acc + (Number(v.teuCapacity) || 0), 0);

      return sendJson(res, 200, {
        isSimulated: true,
        dataSource: 'SIMULASI_LOKAL',
        notice: config.simulationNotice,
        generatedAt: new Date().toISOString(),
        kpis: {
          berthedVessels: berthedCount,
          waitingVessels: waitingCount,
          scheduledVessels: vessels.filter((v) => v.status === 'DIJADWALKAN').length,
          departedVessels: vessels.filter((v) => v.status === 'BERANGKAT').length,
          totalVessels: vessels.length,
          occupiedBerths,
          totalBerths: berths.length,
          berthUtilizationPct: avgUtilization,
          activeContainerTeu: totalTeu,
          inswTotal: insw.length,
          inswApproved: insw.filter((i) => i.status === 'DISETUJUI_SIMULASI').length,
          inswPending: insw.filter((i) => i.status === 'MENUNGGU_VERIFIKASI').length,
          inswRejected: insw.filter(
            (i) => i.status === 'DITOLAK_SIMULASI' || i.status === 'GATEWAY_TIMEOUT_SIMULASI'
          ).length,
        },
        throughputTrend: store.throughputTrend,
        berths: store.berths,
        recentVessels: vessels.slice(0, 6),
        recentInsw: insw.slice(0, 5),
        recentAuditLogs: store.auditLogs.slice(0, 6),
      });
    }

    // Berths
    if (method === 'GET' && pathname === '/api/vessels/berths') {
      return sendJson(res, 200, {
        isSimulated: true,
        dataSource: 'SIMULASI_LOKAL',
        data: getStore().berths,
      });
    }

    // Vessels list / create
    if (method === 'GET' && pathname === '/api/vessels') {
      const store = getStore();
      const status = parsedUrl.searchParams.get('status');
      const search = parsedUrl.searchParams.get('search');
      let result = [...store.vessels];
      if (status && status !== 'SEMUA') {
        result = result.filter((v) => v.status === status);
      }
      if (search) {
        const q = search.trim().toLowerCase();
        result = result.filter(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            v.imoNumber.toLowerCase().includes(q) ||
            v.flag.toLowerCase().includes(q)
        );
      }
      return sendJson(res, 200, {
        isSimulated: true,
        dataSource: 'SIMULASI_LOKAL',
        count: result.length,
        data: result,
      });
    }

    if (method === 'POST' && pathname === '/api/vessels') {
      const rbac = authorizeRole(user, 'ADMIN', 'OPERATOR');
      if (!rbac.ok) return sendJson(res, rbac.status, rbac.body);
      const body = await parseJsonBody(req);
      const errors = validateVesselPayload(body, false);
      if (errors.length > 0) {
        return sendJson(res, 400, {
          error: 'VALIDATION_ERROR',
          message: 'Input data kapal tidak valid.',
          details: errors,
        });
      }
      const store = getStore();
      const newVessel = {
        id: `vsl-${Date.now()}`,
        name: String(body.name).trim(),
        imoNumber: String(body.imoNumber).trim().toUpperCase(),
        flag: String(body.flag).trim(),
        cargoType: body.cargoType ? String(body.cargoType).trim() : 'Petikemas',
        teuCapacity: Number(body.teuCapacity) || 0,
        berthId: body.berthId || null,
        status: body.status,
        eta: body.eta || new Date().toISOString(),
        etd: body.etd || new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        inswRefId: body.inswRefId || null,
        isSimulated: true,
        updatedAt: new Date().toISOString(),
      };
      store.vessels.unshift(newVessel);
      if (newVessel.berthId) {
        const berth = store.berths.find((b) => b.id === newVessel.berthId);
        if (berth && berth.status !== 'PERAWATAN') {
          berth.status = 'TERISI';
          berth.assignedVesselId = newVessel.id;
          berth.utilizationPct = Math.min(95, Math.max(berth.utilizationPct, 65));
        }
      }
      persist();
      addAuditLog('VESSEL_CREATE', user.email, `Menambahkan kapal simulasi ${newVessel.name}.`);
      return sendJson(res, 201, { isSimulated: true, data: newVessel });
    }

    // Vessels/:id
    const vesselMatch = pathname.match(/^\/api\/vessels\/([^/]+)$/);
    if (vesselMatch) {
      const id = decodeURIComponent(vesselMatch[1]);
      const store = getStore();
      const idx = store.vessels.findIndex((v) => v.id === id);

      if (method === 'GET') {
        if (idx === -1) return sendJson(res, 404, { error: 'NOT_FOUND', message: 'Data kapal tidak ditemukan.' });
        return sendJson(res, 200, { isSimulated: true, data: store.vessels[idx] });
      }

      if (method === 'PUT') {
        const rbac = authorizeRole(user, 'ADMIN', 'OPERATOR');
        if (!rbac.ok) return sendJson(res, rbac.status, rbac.body);
        if (idx === -1) return sendJson(res, 404, { error: 'NOT_FOUND', message: 'Data kapal tidak ditemukan.' });
        const body = await parseJsonBody(req);
        const errors = validateVesselPayload(body, true);
        if (errors.length > 0) {
          return sendJson(res, 400, {
            error: 'VALIDATION_ERROR',
            message: 'Pembaruan data kapal tidak valid.',
            details: errors,
          });
        }
        const current = store.vessels[idx];
        const updated = {
          ...current,
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.imoNumber !== undefined ? { imoNumber: String(body.imoNumber).trim().toUpperCase() } : {}),
          ...(body.flag !== undefined ? { flag: String(body.flag).trim() } : {}),
          ...(body.cargoType !== undefined ? { cargoType: String(body.cargoType).trim() } : {}),
          ...(body.teuCapacity !== undefined ? { teuCapacity: Number(body.teuCapacity) } : {}),
          ...(body.berthId !== undefined ? { berthId: body.berthId || null } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          updatedAt: new Date().toISOString(),
        };
        if (current.berthId && (current.berthId !== updated.berthId || updated.status === 'BERANGKAT')) {
          const oldBerth = store.berths.find((b) => b.id === current.berthId);
          if (oldBerth && oldBerth.assignedVesselId === current.id) {
            oldBerth.status = 'KOSONG';
            oldBerth.assignedVesselId = null;
            oldBerth.utilizationPct = 15;
          }
        }
        if (updated.berthId && updated.status !== 'BERANGKAT') {
          const newBerth = store.berths.find((b) => b.id === updated.berthId);
          if (newBerth && newBerth.status !== 'PERAWATAN') {
            newBerth.status = 'TERISI';
            newBerth.assignedVesselId = updated.id;
            newBerth.utilizationPct = Math.max(newBerth.utilizationPct, 70);
          }
        }
        store.vessels[idx] = updated;
        persist();
        addAuditLog('VESSEL_UPDATE', user.email, `Memperbarui kapal ${updated.name} -> ${updated.status}.`);
        return sendJson(res, 200, { isSimulated: true, data: updated });
      }

      if (method === 'DELETE') {
        const rbac = authorizeRole(user, 'ADMIN');
        if (!rbac.ok) return sendJson(res, rbac.status, rbac.body);
        if (idx === -1) return sendJson(res, 404, { error: 'NOT_FOUND', message: 'Data kapal tidak ditemukan.' });
        const [removed] = store.vessels.splice(idx, 1);
        if (removed.berthId) {
          const berth = store.berths.find((b) => b.id === removed.berthId);
          if (berth && berth.assignedVesselId === removed.id) {
            berth.status = 'KOSONG';
            berth.assignedVesselId = null;
            berth.utilizationPct = 0;
          }
        }
        persist();
        addAuditLog('VESSEL_DELETE', user.email, `Menghapus kapal simulasi ${removed.name}.`);
        return sendJson(res, 200, { message: 'Data kapal simulasi berhasil dihapus.', removedId: removed.id });
      }
    }

    // Mock INSW logs / submit / status
    if (method === 'GET' && pathname === '/api/mock-insw/logs') {
      const submissions = listSubmissions();
      return sendJson(res, 200, {
        isSimulated: true,
        dataSource: 'MOCK_INSW_LOKAL',
        connectedToOfficialInsw: false,
        count: submissions.length,
        data: submissions,
      });
    }

    if (method === 'POST' && pathname === '/api/mock-insw/submit') {
      const rbac = authorizeRole(user, 'ADMIN', 'OPERATOR');
      if (!rbac.ok) return sendJson(res, rbac.status, rbac.body);
      const body = await parseJsonBody(req);
      const result = submitMockDocument(body, user.email);
      return sendJson(res, result.httpStatus, result.body);
    }

    const inswStatusMatch = pathname.match(/^\/api\/mock-insw\/status\/([^/]+)$/);
    if (method === 'GET' && inswStatusMatch) {
      const refId = decodeURIComponent(inswStatusMatch[1]);
      const submission = getSubmissionByRef(refId);
      if (!submission) {
        return sendJson(res, 404, {
          error: 'NOT_FOUND',
          message: `Nomor referensi simulasi '${refId}' tidak ditemukan di Mock API INSW.`,
          isSimulated: true,
        });
      }
      return sendJson(res, 200, {
        isSimulated: true,
        dataSource: 'MOCK_INSW_LOKAL',
        connectedToOfficialInsw: false,
        data: submission,
      });
    }

    // System test report
    if (method === 'GET' && pathname === '/api/system/test-report') {
      const reportPath = path.resolve(__dirname, '../reports/combined-test-report.json');
      if (!fs.existsSync(reportPath)) {
        return sendJson(res, 200, {
          available: false,
          message:
            'Laporan pengujian aktual belum dihasilkan. Jalankan "npm run test:report" dari root proyek.',
          report: null,
        });
      }
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      return sendJson(res, 200, { available: true, report });
    }

    // System deployments
    if (method === 'GET' && pathname === '/api/system/deployments') {
      return sendJson(res, 200, {
        isSimulated: true,
        currentVersion: config.version,
        rollbackScript: 'scripts/rollback.sh',
        deployScript: 'scripts/deploy.sh',
        data: getStore().deployments,
      });
    }

    if (method === 'POST' && pathname === '/api/system/deployments/simulate-rollback') {
      const rbac = authorizeRole(user, 'ADMIN');
      if (!rbac.ok) return sendJson(res, rbac.status, rbac.body);
      const body = await parseJsonBody(req);
      const targetVersion = body.targetVersion || '1.0.0';
      if (!isValidSemver(targetVersion)) {
        return sendJson(res, 400, {
          error: 'INVALID_SEMVER',
          message: 'Versi target rollback harus mengikuti format Semantic Versioning.',
        });
      }
      const store = getStore();
      const record = {
        id: `dep-rb-${Date.now()}`,
        version: targetVersion,
        environment: 'local-prototype',
        status: 'ROLLED_BACK_SIMULATION',
        previousVersion: config.version,
        deployedBy: user.email,
        note:
          body.reason ||
          'Simulasi pencatatan rollback melalui dashboard admin (untuk rollback deployment nyata, jalankan scripts/rollback.sh).',
        timestamp: new Date().toISOString(),
        isSimulated: true,
      };
      store.deployments.unshift(record);
      persist();
      addAuditLog('DEPLOYMENT_ROLLBACK_SIM', user.email, `Simulasi rollback ke v${targetVersion}.`);
      return sendJson(res, 201, { isSimulated: true, data: record });
    }

    if (method === 'GET' && pathname === '/api/system/audit-logs') {
      const logs = getStore().auditLogs;
      return sendJson(res, 200, { isSimulated: true, count: logs.length, data: logs });
    }

    return sendJson(res, 404, {
      error: 'NOT_FOUND',
      message: `Endpoint ${method} ${pathname} tidak ditemukan.`,
    });
  } catch (err) {
    return sendJson(res, err.statusCode || 500, {
      error: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'Terjadi kesalahan internal pada server.',
    });
  }
}

function createAppServer() {
  return http.createServer(handleRequest);
}

module.exports = { createAppServer, handleRequest };
