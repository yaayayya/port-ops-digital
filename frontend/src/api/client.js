const API_BASE = '/api';

export function getStoredToken(storage = globalThis.localStorage) {
  return storage ? storage.getItem('portops_token') : null;
}

export function setStoredToken(token, storage = globalThis.localStorage) {
  if (!storage) return;
  if (token) {
    storage.setItem('portops_token', token);
  } else {
    storage.removeItem('portops_token');
  }
}

export async function apiRequest(path, options = {}, fetchImpl = globalThis.fetch) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetchImpl(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Permintaan gagal (HTTP ${response.status})`);
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}
