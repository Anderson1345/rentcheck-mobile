# Pruebas contra un servidor de verdad

El código de la app (`src/api`, las consultas y las pantallas con sus layouts) contra un `rentcheck-backend` levantado en esta
misma máquina, con dos cuentas. `npm test` no las corre: sus archivos terminan en `.servidor.ts(x)`. Se niegan a correr si
`EXPO_PUBLIC_API_URL` no es de esta máquina. Todos los datos son inventados.

## Correrlas (Linux, en la nube)
```bash
# En rentcheck-backend, una vez:
npm ci; bash docs/encargos/bk3/nube/preparar.sh a; npm run build
# En la app:
bash pruebas-servidor/levantar.sh ../rentcheck-backend                 # el puerto sale de su .env.test; «parar» al final lo apaga
EXPO_PUBLIC_API_URL=http://127.0.0.1:3000 npx jest -c pruebas-servidor/jest.config.js [texto del archivo]
```
Hay un solo servidor con un solo reloj: van de a una prueba. Dos corridas a la vez necesitan dos servidores (carriles `a`, `b`, `p`).

Con el servidor de `main` (sin portal), en el puerto 3003 y con la base `rentcheck_main`: `npx jest -c pruebas-servidor/jest.config.js sin-portal`
comprueba que nada del portal se nota. En ese puerto no corren las de `portal/`, y en los demás no corren las de `sin-portal/`.

## Piezas
| Archivo | Para qué |
|---|---|
| `personas.ts` | Cuentas y arriendos por la API: `arrendador()`, `inquilino()`, `contrato()`, `existente()`, `activar()`, `pareja()` |
| `telefono.tsx` | El teléfono de una persona: `abrir('/ruta')`, `tocar`, `escribir`, `dice()`, `salto`, `seguir()`, `peticiones`, `pide(() => funciónDeApi())` |
| `navegador.tsx` | expo-router de prueba. Las rutas salen de `app/`; una dirección que no abre ninguna pantalla falla |
| `red.ts` | Anota cada petición. `lenta(ms)`, `apagar()`, `cortarAntes(...)` y `cortarDespues(...)`: esta última llega al servidor y pierde la respuesta |
| `archivos.ts` | Fotos y papeles de ejemplo que se suben de verdad; `elegir('sala.jpg')` es lo que escogerá la persona; `compartidos` |
| `tiempo.ts`, `reloj.cjs` | `saltarADia(31)` adelanta el servidor y la app; después, `persona.entrar()` |
| `humo.servidor.tsx` | Que el arnés mismo funcione |
| `visor/` | La app en un navegador, a 360 de ancho |

Las tareas diarias se piden con `POST /interno/tareas-diarias?esperar=true` y `X-Tareas-Secret: solo-para-pruebas-locales`.

## Verla en el navegador
```bash
bash pruebas-servidor/visor/armar.sh 3000                              # otra vez después de cambiar la app
node pruebas-servidor/visor/mirar.mjs 3000 /tmp/rentcheck-pruebas-3000/humo.json --letra 1.6
```
El escenario lo deja una prueba con `guardarEscenario`. Por cada ruta queda una imagen y se dice cuántas peticiones hizo, cuáles
repitió, qué texto se corta y qué salió por la consola. `react-native-web` se instala solo en la copia de `/tmp`. No reemplaza al
teléfono: teclado, cámara, compartir y calendario son suplentes.
