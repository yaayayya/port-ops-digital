export function formatDateTime(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatNumber(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('id-ID');
}

export function getVesselStatusBadge(status) {
  switch (status) {
    case 'BONGKAR_MUAT':
      return { label: 'Bongkar Muat', className: 'badge-info' };
    case 'SANDAR':
      return { label: 'Sandar', className: 'badge-success' };
    case 'LABUH':
      return { label: 'Antrean Labuh', className: 'badge-warning' };
    case 'DIJADWALKAN':
      return { label: 'Dijadwalkan', className: 'badge-neutral' };
    case 'BERANGKAT':
      return { label: 'Berangkat', className: 'badge-neutral' };
    default:
      return { label: status || '-', className: 'badge-neutral' };
  }
}

export function getInswStatusBadge(status) {
  switch (status) {
    case 'DISETUJUI_SIMULASI':
      return { label: 'Disetujui (Simulasi)', className: 'badge-success' };
    case 'MENUNGGU_VERIFIKASI':
      return { label: 'Menunggu Verifikasi', className: 'badge-warning' };
    case 'DITOLAK_SIMULASI':
      return { label: 'Ditolak (Simulasi)', className: 'badge-danger' };
    case 'GATEWAY_TIMEOUT_SIMULASI':
      return { label: 'Timeout (Simulasi)', className: 'badge-danger' };
    default:
      return { label: status || '-', className: 'badge-neutral' };
  }
}

export function canMutateOperations(role) {
  return role === 'ADMIN' || role === 'OPERATOR';
}

export function isAdmin(role) {
  return role === 'ADMIN';
}
