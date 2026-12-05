#!/bin/zsh
set -euo pipefail
SCRIPT_DIR="${0:A:h}"
PROJECT_DIR="${SCRIPT_DIR:h}"
cd "$PROJECT_DIR"

if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  print -u2 "Node.js 20.19+ est requis (https://nodejs.org)."
  exit 1
fi
if ! command -v python3 >/dev/null; then
  print -u2 "Python 3.11+ est requis."
  exit 1
fi

python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -e '.[test]'
npm --prefix frontend ci
npm --prefix frontend run build
mkdir -p .mimir
print "Installation terminée. Lancez ./scripts/start_mimir.command"

