const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { isValidSemver, parseSemver, bumpSemver } = require('../../src/utils/semver');
const { hashPassword, verifyPassword, signJwt, verifyJwt } = require('../../src/utils/crypto');

describe('Unit Test: SemVer & Crypto Utilities', () => {
  it('validates standard SemVer versions', () => {
    assert.equal(isValidSemver('1.0.0'), true);
    assert.equal(isValidSemver('2.4.15'), true);
    assert.equal(isValidSemver('1.0.0-alpha.1'), true);
    assert.equal(isValidSemver('1.0'), false);
    assert.equal(isValidSemver('v1.0.0'), false);
    assert.equal(isValidSemver(null), false);
  });

  it('parses and bumps SemVer components correctly', () => {
    assert.deepEqual(parseSemver('1.3.7-beta.2'), {
      major: 1,
      minor: 3,
      patch: 7,
      prerelease: 'beta.2',
      build: null,
      raw: '1.3.7-beta.2',
    });
    assert.equal(bumpSemver('1.2.3', 'patch'), '1.2.4');
    assert.equal(bumpSemver('1.2.3', 'minor'), '1.3.0');
    assert.equal(bumpSemver('1.2.3', 'major'), '2.0.0');
    assert.throws(() => parseSemver('invalid'), /Semantic Versioning/);
    assert.throws(() => bumpSemver('1.2.3', 'invalid'), /Tipe bump/);
  });

  it('hashes and verifies passwords using scrypt securely', () => {
    const hash = hashPassword('Rahasia123!');
    assert.equal(hash.includes(':'), true);
    assert.equal(verifyPassword('Rahasia123!', hash), true);
    assert.equal(verifyPassword('Salah!', hash), false);
    assert.equal(verifyPassword('Rahasia123!', 'malformed'), false);
  });

  it('signs and verifies HS256 JWT tokens and rejects tampering', () => {
    const token = signJwt({ sub: 'u1', role: 'ADMIN' }, 'test-secret', 60);
    const decoded = verifyJwt(token, 'test-secret');
    assert.equal(decoded.sub, 'u1');
    assert.equal(decoded.role, 'ADMIN');
    assert.throws(() => verifyJwt(token, 'wrong-secret'));
    assert.throws(() => verifyJwt('bad.token'));
  });
});
