#!/usr/bin/env bash
set -euo pipefail

# Skrip deployment berversi dengan verifikasi health check dan auto-rollback
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VERSION="${1:-$(tr -d '[:space:]' < "$ROOT_DIR/VERSION")}"
DEPLOY_ROOT="${DEPLOY_ROOT:-$ROOT_DIR/.deployments}"
RELEASES_DIR="$DEPLOY_ROOT/releases"
CURRENT_LINK="$DEPLOY_ROOT/current"
HISTORY_FILE="$DEPLOY_ROOT/history.log"
HEALTH_URL="${HEALTH_URL:-http://localhost:4000/api/health}"
SIMULATE_FAIL="${SIMULATE_FAIL:-false}"

mkdir -p "$RELEASES_DIR"

PREV_TARGET=""
if [ -L "$CURRENT_LINK" ]; then
  PREV_TARGET="$(readlink "$CURRENT_LINK")"
fi

NEW_RELEASE="$RELEASES_DIR/v$VERSION"
echo "[DEPLOY] Menyiapkan rilis v$VERSION di $NEW_RELEASE..."
rm -rf "$NEW_RELEASE"
mkdir -p "$NEW_RELEASE/backend" "$NEW_RELEASE/frontend"

cp -r "$ROOT_DIR/backend/src" "$NEW_RELEASE/backend/"
cp "$ROOT_DIR/backend/package.json" "$NEW_RELEASE/backend/"
if [ -d "$ROOT_DIR/frontend/dist" ]; then
  cp -r "$ROOT_DIR/frontend/dist" "$NEW_RELEASE/frontend/"
fi
echo "$VERSION" > "$NEW_RELEASE/VERSION"

echo "[DEPLOY] Mengarahkan symlink current -> $NEW_RELEASE"
ln -sfn "$NEW_RELEASE" "$CURRENT_LINK"

echo "[HEALTHCHECK] Memverifikasi $HEALTH_URL ..."
HEALTH_OK=true
if [ "$SIMULATE_FAIL" = "true" ]; then
  echo "[HEALTHCHECK] Simulasi kegagalan health check diaktifkan!"
  HEALTH_OK=false
elif ! curl -sf --max-time 5 "$HEALTH_URL" > /dev/null; then
  echo "[HEALTHCHECK] Endpoint $HEALTH_URL tidak merespons sehat!"
  HEALTH_OK=false
fi

if [ "$HEALTH_OK" = "false" ]; then
  echo "[DEPLOY] Deployment v$VERSION GAGAL. Menjalankan rollback otomatis..."
  "$ROOT_DIR/scripts/rollback.sh" "$PREV_TARGET"
  echo "$(date -u +"%Y-%m-%dT%H:%M:%SZ") | v$VERSION | FAILED_ROLLED_BACK" >> "$HISTORY_FILE"
  exit 1
fi

echo "$(date -u +"%Y-%m-%dT%H:%M:%SZ") | v$VERSION | DEPLOYED_OK" >> "$HISTORY_FILE"
echo "[DEPLOY] Sukses! Rilis aktif sekarang: v$VERSION"
