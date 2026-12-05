#!/bin/zsh
set -euo pipefail
SCRIPT_DIR="${0:A:h}"
PROJECT_DIR="${SCRIPT_DIR:h}"
PID_FILE="$PROJECT_DIR/.mimir/server.pid"
if [[ ! -f "$PID_FILE" ]]; then
  print "Aucune instance Mimir enregistrée."
  exit 0
fi
PID="$(<"$PID_FILE")"
if kill -0 "$PID" 2>/dev/null; then
  kill "$PID"
  for _ in {1..20}; do kill -0 "$PID" 2>/dev/null || break; sleep .1; done
  print "Mimir arrêté (PID $PID)."
else
  print "L'instance enregistrée n'était plus active."
fi
rm -f "$PID_FILE"

