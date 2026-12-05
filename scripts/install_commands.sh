#!/bin/zsh
# Installe les commandes mimir, mimir-start et mimir-stop dans ~/.local/bin.
set -euo pipefail
SCRIPT_DIR="${0:A:h}"
BIN="${MIMIR_BIN_DIR:-$HOME/.local/bin}"
mkdir -p "$BIN"
chmod +x "$SCRIPT_DIR/mimir" "$SCRIPT_DIR"/*.command
for name in mimir mimir-start mimir-stop; do
  ln -sf "$SCRIPT_DIR/mimir" "$BIN/$name"
done
print "Commandes installées dans $BIN : mimir, mimir-start, mimir-stop"
if [[ ":$PATH:" != *":$BIN:"* ]]; then
  print "Ajoutez ce dossier au PATH :  echo 'export PATH=\"$BIN:\$PATH\"' >> ~/.zshrc && source ~/.zshrc"
fi
