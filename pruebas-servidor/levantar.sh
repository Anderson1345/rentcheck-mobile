#!/usr/bin/env bash
# Levanta (o vuelve a levantar) el servidor local ya compilado, con el reloj que se puede adelantar.
#   bash pruebas-servidor/levantar.sh <carpeta de rentcheck-backend>          → el puerto sale de su .env.test
#   bash pruebas-servidor/levantar.sh <carpeta de rentcheck-backend> parar
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
cd "${1:?Falta la carpeta de rentcheck-backend}"
puerto="$(sed -n 's/^PORT=//p' .env.test)"
datos="/tmp/rentcheck-pruebas-$puerto"
mkdir -p "$datos"
if [ -f "$datos/pid" ]; then kill "$(cat "$datos/pid")" 2>/dev/null || true; sleep 1; rm -f "$datos/pid"; fi
[ "${2:-}" = parar ] && exit 0
if (echo > "/dev/tcp/127.0.0.1/$puerto") 2>/dev/null; then echo "El puerto $puerto ya lo usa otro programa: ciérralo primero"; exit 1; fi
echo 0 > "$datos/reloj"
# El secreto de las tareas diarias es inventado y solo vale en esta máquina.
RELOJ_ARCHIVO="$datos/reloj" TAREAS_SECRET=solo-para-pruebas-locales URL_PUBLICA_BACKEND="http://127.0.0.1:$puerto" \
  NODE_OPTIONS="--require=$aqui/reloj.cjs" setsid nohup bash docs/encargos/bk3/nube/con-nube.sh --entorno \
  node --max-old-space-size=300 dist/src/main > "$datos/servidor.log" 2>&1 &
# Todo lo de arriba se reemplaza a sí mismo (exec): este es el número del servidor.
proceso=$!
echo "$proceso" > "$datos/pid"
for _ in $(seq 60); do
  # Si se cerró (el puerto lo tiene otro), quien contesta no es este.
  kill -0 "$proceso" 2>/dev/null || break
  if curl -sf --noproxy '*' "http://127.0.0.1:$puerto/legal/politica/version" >/dev/null; then
    echo "Servidor en http://127.0.0.1:$puerto (registro: $datos/servidor.log)"
    exit 0
  fi
  sleep 0.5
done
rm -f "$datos/pid"
echo "No arrancó: mira $datos/servidor.log"; exit 1
