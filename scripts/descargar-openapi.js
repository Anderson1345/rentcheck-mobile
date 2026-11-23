// Descarga el OpenAPI del backend a docs/api/openapi.json (luego: npm run api:tipos).
// La URL sale SIEMPRE de la variable OPENAPI_URL: no hay valor por defecto, para que nadie apunte a
// producción sin querer antes de que el backend esté desplegado. Con el backend local corriendo:
//
//   PowerShell:  $env:OPENAPI_URL = "http://localhost:3000/api-json"; npm run api:descargar
//   bash:        OPENAPI_URL=http://localhost:3000/api-json npm run api:descargar
//
// Escribe el archivo solo si la respuesta es un OpenAPI válido (así una página de error no lo pisa).

const fs = require('node:fs');
const path = require('node:path');

const DESTINO = path.join(__dirname, '..', 'docs', 'api', 'openapi.json');

async function main() {
  const url = process.env.OPENAPI_URL;
  if (!url) {
    console.error(
      'Falta OPENAPI_URL (por ejemplo http://localhost:3000/api-json). No hay valor por defecto a propósito.',
    );
    process.exit(1);
  }

  const respuesta = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!respuesta.ok) {
    console.error(`El servidor respondió ${respuesta.status}. No se escribió nada.`);
    process.exit(1);
  }
  const texto = await respuesta.text();

  let documento;
  try {
    documento = JSON.parse(texto);
  } catch {
    console.error('La respuesta no es JSON. No se escribió nada.');
    process.exit(1);
  }
  if (typeof documento?.openapi !== 'string' || typeof documento?.paths !== 'object') {
    console.error('La respuesta no parece un OpenAPI. No se escribió nada.');
    process.exit(1);
  }

  // Mismo formato que el archivo de siempre: una sola línea, tal como lo entrega Swagger.
  fs.writeFileSync(DESTINO, texto);
  const rutas = Object.keys(documento.paths).length;
  const esquemas = Object.keys(documento.components?.schemas ?? {}).length;
  console.log(`docs/api/openapi.json actualizado: ${rutas} rutas, ${esquemas} esquemas.`);
}

main().catch((error) => {
  // Sin imprimir la URL ni el cuerpo: solo el tipo de fallo.
  console.error(`No se pudo descargar el OpenAPI (${error?.name ?? 'error'}). ¿Está corriendo el backend?`);
  process.exit(1);
});
