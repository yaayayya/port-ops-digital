const fs = require('fs');
const path = require('path');
const { bumpSemver, isValidSemver } = require('../backend/src/utils/semver');

const rootDir = path.resolve(__dirname, '..');
const bumpType = process.argv[2] || 'patch';

const versionPath = path.join(rootDir, 'VERSION');
const currentVersion = fs.readFileSync(versionPath, 'utf8').trim();

if (!isValidSemver(currentVersion)) {
  console.error(`Versi saat ini tidak valid SemVer: ${currentVersion}`);
  process.exit(1);
}

const nextVersion = bumpSemver(currentVersion, bumpType);
fs.writeFileSync(versionPath, `${nextVersion}\n`);

const pkgFiles = [
  path.join(rootDir, 'package.json'),
  path.join(rootDir, 'backend/package.json'),
  path.join(rootDir, 'frontend/package.json'),
];

for (const file of pkgFiles) {
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  pkg.version = nextVersion;
  fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
}

console.log(`Versi dinaikkan sesuai Semantic Versioning: v${currentVersion} -> v${nextVersion}`);
console.log('Jangan lupa memperbarui CHANGELOG.md sebelum membuat git tag.');
