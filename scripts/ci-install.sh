#!/usr/bin/env bash
# Instala navegadores y dependencias del sistema en Ubuntu, con reintentos. Uso: scripts/ci-install.sh chromium firefox
# El 28 de diciembre de 2026 un servidor de paquetes lento agoto 10 minutos: cortar y volver a empezar suele bastar.
set -euo pipefail

ATTEMPTS=3
LIMIT=${INSTALL_TIMEOUT:-180}

retry() {
  local attempt
  for ((attempt = 1; attempt <= ATTEMPTS; attempt++)); do
    "$@" && return 0
    echo "Intento $attempt de $ATTEMPTS sin exito: $*" >&2
  done
  return 1
}

# Como administrador desde el principio: `timeout` no puede detener un apt que se lanzo con sudo desde dentro.
system_packages() {
  sudo dpkg --configure -a # por si el intento anterior se corto a medias
  sudo env "PATH=$PATH" timeout --kill-after=10 "$LIMIT" npx playwright install-deps "$@"
}

browsers() {
  timeout --kill-after=10 "$LIMIT" npx playwright install "$@"
}

retry system_packages "$@"
retry browsers "$@"
