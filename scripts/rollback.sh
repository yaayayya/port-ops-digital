#!/usr/bin/env bash
set -euo pipefail

# Skrip rollback deployment menuju rilis sehat sebelumnya
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_ROOT="${DEPLOY_ROOT:-$ROOT_DIR/.deployments}"
RELEASES_DIR="$DEPLOY_ROOT/releases"
CURRENT_LINK="$DEPLOY_ROOT/current"
HISTORY_FILE="$DEPLOY_ROOT/history.log"
TARGET_RELEASE="${1:-}"

if [ -z "$TARGET_RELEASE" ]; then
  # Cari rilis selain target current saat ini
  CURRENT_TARGET=""
  if [ -L "$CURRENT_LINK" ]; then
    CURRENT_TARGET="$(readlink "$CURRENT_LINK")"
  fi
  for candidate in $(ls -1dt "$RELEASES_DIR"/v* 2>/dev/null || true); do
    if [ "$candidate" != "$CURRENT_TARGET" ]; then
      TARGET_RELEASE="$candidate"
      break
    fi
  done
fi

if [ -z "$TARGET_RELEASE" ] || [ ! -d "$TARGET_RELEASE" ]; then
  echo "[ROLLBACK] Tidak ditemukan rilis sehat sebelumnya untuk rollback."
  exit 1
fi

echo "[ROLLBACK] Mengembalikan symlink current -> $TARGET_RELEASE"
ln -sfn "$TARGET_RELEASE" "$CURRENT_LINK"

ROLLED_VER="unknown"
if [ -f "$TARGET_RELEASE/VERSION" ]; then
  ROLLED_VER="$(tr -d '[:space:]' < "$TARGET_RELEASE/VERSION")"
fi

echo "$(date -u +"%Y-%m-%dT%H:%M:%SZ") | v$ROLLED_VER | ROLLBACK_OK" >> "$HISTORY_FILE"
echo "[ROLLBACK] Rollback berhasil! Versi aktif sekarang: v$ROLLED_VER"
