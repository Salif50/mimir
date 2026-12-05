#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -x .venv/bin/uvicorn ]]; then
  echo "Environnement absent. Lancez d'abord : make setup" >&2
  exit 1
fi
if [[ ! -f frontend/dist/index.html ]]; then
  echo "Interface non construite. Lancez d'abord : make build" >&2
  exit 1
fi

HOST="${MIMIR_HOST:-127.0.0.1}"
PORT="${MIMIR_PORT:-8765}"
echo "Mimir est disponible sur http://${HOST}:${PORT} (Ctrl+C pour arrêter)."
exec .venv/bin/uvicorn backend.app.main:app --host "$HOST" --port "$PORT"
