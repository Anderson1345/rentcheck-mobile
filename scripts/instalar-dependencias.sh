#!/usr/bin/env bash
# Instala dependencias al iniciar una sesión de Claude Code en la nube.
# - Solo corre en la nube (CLAUDE_CODE_REMOTE=true); en el PC no hace nada.
# - Corre `npm ci` solo si cambió package.json, package-lock.json o este script.
# - Nunca rompe la sesión: siempre termina con exit 0.

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

(
  set -e
  raiz="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
  cd "$raiz"

  marca="node_modules/.instalar.sha256"
  actual="$(sha256sum package.json package-lock.json scripts/instalar-dependencias.sh)"

  if [ -d node_modules ] && [ -f "$marca" ] && [ "$(cat "$marca")" = "$actual" ]; then
    echo "[instalar-dependencias] Sin cambios; se omite npm ci."
    exit 0
  fi

  echo "[instalar-dependencias] Ejecutando npm ci…"
  npm ci --no-audit --no-fund
  mkdir -p node_modules
  printf '%s\n' "$actual" > "$marca"
  echo "[instalar-dependencias] Listo."
) || echo "[instalar-dependencias] ERROR: falló la instalación (código $?). La sesión continúa; revisa el mensaje anterior." >&2

exit 0
