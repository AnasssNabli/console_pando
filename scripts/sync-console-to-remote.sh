#!/usr/bin/env bash
# Copy this Next.js console app to another server via rsync over SSH.
# Usage (password auth):
#   export SSHPASS='your-root-password'
#   ./scripts/sync-console-to-remote.sh
# Usage (SSH key — preferred):
#   ./scripts/sync-console-to-remote.sh
#
# Override defaults:
#   REMOTE_HOST=161.97.138.95 REMOTE_PORT=10013 REMOTE_PATH=/var/www/console.panddo.com ./scripts/sync-console-to-remote.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REMOTE_HOST="${REMOTE_HOST:-161.97.138.95}"
REMOTE_PORT="${REMOTE_PORT:-10013}"
REMOTE_USER="${REMOTE_USER:-root}"
REMOTE_PATH="${REMOTE_PATH:-/var/www/console.panddo.com}"

if [[ -n "${SSHPASS:-}" ]] && command -v sshpass >/dev/null 2>&1; then
  RSYNC_SSH="sshpass -e ssh -p ${REMOTE_PORT} -o StrictHostKeyChecking=accept-new"
  SSH_CMD=(sshpass -e ssh -p "$REMOTE_PORT" -o StrictHostKeyChecking=accept-new "${REMOTE_USER}@${REMOTE_HOST}")
else
  RSYNC_SSH="ssh -p ${REMOTE_PORT} -o StrictHostKeyChecking=accept-new"
  SSH_CMD=(ssh -p "$REMOTE_PORT" -o StrictHostKeyChecking=accept-new "${REMOTE_USER}@${REMOTE_HOST}")
fi

echo "Creating ${REMOTE_PATH} on ${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_PORT} ..."
"${SSH_CMD[@]}" "mkdir -p '${REMOTE_PATH}'"

echo "Rsync from ${ROOT}/ to ${REMOTE_PATH}/ (excluding node_modules, .next, out) ..."
rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.next' \
  --exclude 'out' \
  -e "$RSYNC_SSH" \
  "${ROOT}/" \
  "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_PATH}/"

echo "Done. On the remote host: cd ${REMOTE_PATH} && npm ci && npm run build (and copy/configure .env)."
