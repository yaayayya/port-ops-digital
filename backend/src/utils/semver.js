const SEMVER_REGEX =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

function isValidSemver(version) {
  if (typeof version !== 'string') return false;
  return SEMVER_REGEX.test(version.trim());
}

function parseSemver(version) {
  if (!isValidSemver(version)) {
    throw new Error(`Versi tidak mengikuti standar Semantic Versioning: "${version}"`);
  }
  const match = version.trim().match(SEMVER_REGEX);
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] || null,
    build: match[5] || null,
    raw: version.trim(),
  };
}

function bumpSemver(version, type) {
  const parsed = parseSemver(version);
  switch (type) {
    case 'major':
      return `${parsed.major + 1}.0.0`;
    case 'minor':
      return `${parsed.major}.${parsed.minor + 1}.0`;
    case 'patch':
      return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
    default:
      throw new Error(`Tipe bump tidak valid: "${type}". Gunakan major, minor, atau patch.`);
  }
}

module.exports = {
  isValidSemver,
  parseSemver,
  bumpSemver,
};
