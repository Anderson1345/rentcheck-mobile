#!/usr/bin/env bash
# Arma la app para el navegador en una copia aparte (/tmp/visor-<puerto>): react-native-web solo existe ahí, no en la app.
#   bash pruebas-servidor/visor/armar.sh 3000     (el puerto del servidor local)
# La primera vez tarda un poco más de un minuto; después, lo que tarde en compilar. Para verla: mirar.mjs.
set -euo pipefail
puerto="${1:?Falta el puerto del servidor local}"
aqui="$(cd "$(dirname "$0")" && pwd)"
app="$(cd "$aqui/../.." && pwd)"
copia="/tmp/visor-$puerto/app"
mkdir -p "$copia"
if [ ! -d "$copia/node_modules/react-native-web" ]; then
  extras="/tmp/visor-$puerto/extras"
  mkdir -p "$extras"
  npm i --prefix "$extras" --no-audit --no-fund --legacy-peer-deps react-native-web@0.22.0 react-dom@19.3.0 >/dev/null 2>&1
  rm -rf "$copia/node_modules"
  cp -al "$app/node_modules" "$copia/node_modules"
  for m in "$extras"/node_modules/*; do
    [ -e "$copia/node_modules/$(basename "$m")" ] || cp -r "$m" "$copia/node_modules/"
  done
  node "$aqui/letra.mjs" "$copia/node_modules/react-native-web/dist/exports"
fi
for d in app src assets; do rm -rf "${copia:?}/$d"; cp -r "$app/$d" "$copia/$d"; done
rm -rf "$copia/src/__tests__" "$copia/src/pruebas" "$copia/suplentes"
find "$copia/src" -name __tests__ -type d -prune -exec rm -rf {} +
cp "$app/package.json" "$app/app.json" "$app/tsconfig.json" "$copia/"
cp -r "$aqui/suplentes" "$copia/suplentes"
cp "$aqui/metro.config.js" "$copia/metro.config.js"
cd "$copia"
# La app le habla al visor, que pasa todo al servidor local (mirar.mjs).
EXPO_PUBLIC_API_URL="http://localhost:$((puerto + 1000))/api" EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 CI=1 \
  npx expo export --platform web --output-dir dist > "/tmp/visor-$puerto/armar.log" 2>&1 || { tail -40 "/tmp/visor-$puerto/armar.log"; exit 1; }
echo "Visor listo en $copia/dist"
