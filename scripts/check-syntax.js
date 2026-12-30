const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { isValidSemver } = require('../backend/src/utils/semver');

const rootDir = path.resolve(__dirname, '..');

function walk(dir, exts) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'coverage') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walk(full, exts));
    } else if (exts.includes(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

const version = fs.readFileSync(path.join(rootDir, 'VERSION'), 'utf8').trim();
if (!isValidSemver(version)) {
  console.error(`Gagal: berkas VERSION tidak valid SemVer ("${version}").`);
  process.exit(1);
}

const jsFiles = [
  ...walk(path.join(rootDir, 'backend/src'), ['.js']),
  ...walk(path.join(rootDir, 'scripts'), ['.js']),
];

for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

console.log(`Pemeriksaan sintaks & SemVer (v${version}) berhasil pada ${jsFiles.length} berkas.`);
