#!/bin/zsh
set -euo pipefail
SCRIPT_DIR="${0:A:h}"
PROJECT_DIR="${SCRIPT_DIR:h}"
STATE_DIR="$PROJECT_DIR/.mimir"
PID_FILE="$STATE_DIR/server.pid"
LOG_FILE="$STATE_DIR/server.log"
PORT="${MIMIR_PORT:-8765}"
HOST="127.0.0.1"
mkdir -p "$STATE_DIR"
cd "$PROJECT_DIR"

if [[ -f "$PID_FILE" ]] && kill -0 "$(<"$PID_FILE")" 2>/dev/null; then
  print "Mimir est déjà lancé (PID $(<"$PID_FILE"))."
  open -a "Google Chrome" "http://$HOST:$PORT" 2>/dev/null || open "http://$HOST:$PORT"
  exit 0
fi
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  print -u2 "Le port $PORT est déjà utilisé. Choisissez MIMIR_PORT=un_autre_port."
  exit 1
fi
if [[ ! -x .venv/bin/uvicorn || ! -f frontend/dist/index.html ]]; then
  print -u2 "Installation absente. Exécutez d'abord ./scripts/setup_macos.sh"
  exit 1
fi

nohup .venv/bin/uvicorn backend.app.main:app --host "$HOST" --port "$PORT" >>"$LOG_FILE" 2>&1 &
SERVER_PID=$!
print "$SERVER_PID" > "$PID_FILE"
for _ in {1..40}; do
  if curl -fsS "http://$HOST:$PORT/api/health" >/dev/null 2>&1; then
    print "Mimir est prêt sur http://$HOST:$PORT (PID $SERVER_PID)."
    open -a "Google Chrome" "http://$HOST:$PORT" 2>/dev/null || open "http://$HOST:$PORT"
    exit 0
  fi
  sleep .25
done
print -u2 "Mimir n'a pas démarré. Consultez $LOG_FILE"
kill "$SERVER_PID" 2>/dev/null || true
rm -f "$PID_FILE"
exit 1

