const config = require('../config');
const { getStore } = require('../data/store');
const { signJwt, verifyJwt } = require('../utils/crypto');

function signToken(user) {
  return signJwt(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    config.jwtSecret,
    config.jwtExpiresInSeconds
  );
}

function authenticateUser(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      body: {
        error: 'UNAUTHORIZED',
        message: 'Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
      },
    };
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = verifyJwt(token, config.jwtSecret);
    const store = getStore();
    const user = store.users.find((u) => u.id === payload.sub);
    if (!user) {
      return {
        ok: false,
        status: 401,
        body: {
          error: 'UNAUTHORIZED',
          message: 'Pengguna tidak lagi aktif atau tidak ditemukan.',
        },
      };
    }
    return {
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
      },
    };
  } catch {
    return {
      ok: false,
      status: 401,
      body: {
        error: 'UNAUTHORIZED',
        message: 'Token autentikasi tidak valid atau sudah kedaluwarsa.',
      },
    };
  }
}

function authorizeRole(user, ...allowedRoles) {
  if (!user) {
    return {
      ok: false,
      status: 401,
      body: { error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' },
    };
  }
  if (!allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      body: {
        error: 'FORBIDDEN',
        message: `Akses ditolak. Peran '${user.role}' tidak memiliki izin untuk aksi ini (dibutuhkan: ${allowedRoles.join(' / ')}).`,
      },
    };
  }
  return { ok: true };
}

module.exports = {
  signToken,
  authenticateUser,
  authorizeRole,
};
