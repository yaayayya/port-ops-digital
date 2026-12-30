const fs = require('node:fs');
const path = require('node:path');

function loadEnv() {
  const envPath = path.resolve(__dirname, '../../.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

loadEnv();

function getAppVersion() {
  const versionFile = path.resolve(__dirname, '../../../VERSION');
  if (fs.existsSync(versionFile)) {
    return fs.readFileSync(versionFile, 'utf8').trim();
  }
  const pkg = require('../../package.json');
  return pkg.version || '1.0.0';
}

const config = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'port-ops-dev-secret-change-in-production',
  jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS) || 8 * 3600,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  version: getAppVersion(),
  simulationMode: true,
  simulationNotice:
    'MODE SIMULASI: Seluruh data operasional dan endpoint INSW adalah data/Mock API simulasi lokal, bukan koneksi resmi ke Indonesia National Single Window (INSW).',
  persistStore: process.env.NODE_ENV !== 'test',
  storeFilePath: path.resolve(__dirname, '../../data/runtime-store.json'),
};

module.exports = config;
