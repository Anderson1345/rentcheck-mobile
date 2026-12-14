# RentCheck móvil — reglas para agentes

## Stack
Expo (SDK estable actual) + TypeScript estricto + Expo Router + TanStack Query + React Hook Form + Zod + expo-secure-store. Tipos de la API generados en src/api/tipos.gen.ts desde docs/api/openapi.json (npm run api:tipos). No escribir tipos de la API a mano.

## Reglas
- La app no decide reglas de negocio: muestra lo que responde la API y valida formularios solo para ayudar al usuario.
- Dinero en centavos (entero) en todo el código; formatear a pesos solo en la vista (src/utilidades/dinero.ts).
- Token solo en expo-secure-store. Nada sensible en AsyncStorage ni en logs.
- URLs firmadas de archivos: nunca guardarlas; volver a pedir el recurso.
- Errores: mostrar según error.codigo de la API; un mensaje genérico si no hay código.
- La primera petición puede tardar hasta 60 s (Render dormido): mostrar "Conectando con el servidor…".
- Imágenes: comprimir con expo-image-manipulator (ancho máximo 1600, JPEG 0.75) antes de subir.
- Pantallas de un rol solo dentro de su grupo de rutas: (arrendador) o (inquilino).
- Textos de interfaz en español de Colombia.
- Las pruebas no pueden depender de la fecha de hoy: usa un reloj simulado o calcula lo esperado de forma independiente; nunca una cadena de fecha fija contra un valor relativo a hoy.

## Verificación antes de reportar
npx tsc --noEmit && npm run lint && npx expo-doctor
Describe el recorrido manual para probar en el teléfono.

## Prohibido
- Modificar ../rentcheck-backend o ../rentcheck-frontend.
- Agregar dependencias que no pida el prompt sin justificarlo en el reporte.
- Push o merge.


## Trabajo en paralelo

Varias IA trabajan a la vez, cada una en su propio *git worktree* (carpeta `carriles\mobile-<carril>` junto a este repositorio), con su rama, su puerto y sus bases. Las herramientas están en `..\_herramientas\` (carpeta hermana de este repositorio) y se ejecutan con `powershell -ExecutionPolicy Bypass -File <script>`: `carril.ps1` (crear, cambiar, cerrar y listar carriles), `verificar-zona.ps1` (comprueba tu zona) e `integrar.ps1` (lo usa Jesús para fusionar).

### (a) El encabezado CARRIL de un prompt
Un prompt que empieza con `CARRIL: B | REPO: ... | RAMA: ... | ZONA: ... | DUEÑO DE COMPARTIDOS: ...` te dice quién eres y qué puedes tocar. `CARRIL` es la letra de tu carril (A es la carpeta principal; B, C y D son worktrees), `ZONA` son los patrones de archivos que puedes modificar o crear y `DUEÑO DE COMPARTIDOS` es el único carril que puede tocar los archivos compartidos de abajo. Trabaja siempre dentro de la carpeta de tu carril, en tu rama, y nunca en `main`.

### (b) Tu zona
Solo puedes **modificar o crear** archivos que casen con los patrones de tu ZONA. Todo lo demás es **solo lectura**, aunque creas que arreglarlo es obvio.

### (c) Archivos compartidos de este repositorio
Solo los toca el dueño indicado en el prompt. Si no eres el dueño, cualquier cambio en ellos cuenta como "fuera de zona" (lo detecta `verificar-zona.ps1`, que lee esta lista).

<!-- COMPARTIDOS:INICIO -->
- `package.json`
- `package-lock.json`
- `app.json`
- `eas.json`
- `jest.config*`
- `babel.config*`
- `docs/api/openapi.json`
- `src/api/tipos.gen.ts`
- `src/api/cliente.ts`
- `src/tema.ts`
- `src/utilidades/errores.ts` — así figura en el encargo; en el repositorio el diccionario de errores vive en `src/api/errores.ts`, que también se vigila
- `src/api/errores.ts`
- `src/utilidades/dinero.ts`
- `src/utilidades/fechas.ts`
- `app/**/_layout.tsx`
- `existentes:src/componentes/**` — los archivos que YA existen en `src/componentes/**`; crear archivos nuevos dentro de tu zona sí se puede
- `src/pruebas/**`
- `AGENTS.md`
- `CLAUDE.md`
- `docs/**`
<!-- COMPARTIDOS:FIN -->

### (d) Si necesitas algo fuera de tu zona
No lo cambies. Escríbelo en el reporte como **PETICIÓN DE CAMBIO**: qué archivo, qué cambio exacto y por qué lo necesitas. El dueño lo aplica.

### (e) Reglas de los carriles B/C/D
No modifican pruebas existentes (solo agregan pruebas nuevas dentro de su zona; si un fixture existente debe cambiar, es una PETICIÓN DE CAMBIO) y no agregan dependencias.

### (f) Puertos y bases por carril
Puertos: la app no abre puertos en los carriles. Solo la carpeta principal (A) podría levantar Expo, y ningún carril B/C/D lo hace.
Bases: no aplica a la app (no hay bases de datos). El `.env` del carril es una copia del de la carpeta principal (`EXPO_PUBLIC_API_URL`) y no se modifica.

### (g) Pruebas por carril
- **Carril A** (verificación completa, desde la carpeta principal): `npx tsc --noEmit; npm run lint; npx expo-doctor; npx jest --maxWorkers=3` (en PowerShell 5.1 se separan con `;`, no con `&&`).
- **Carriles B/C/D**: solo lo de tu zona, con un solo proceso de jest:
  - `npx tsc --noEmit`
  - `npm run lint` (en la app es `expo lint`, sin `--fix`).
  - Pruebas de tu carpeta o archivo: `npx jest --maxWorkers=1 <ruta>` (por ejemplo `npx jest --maxWorkers=1 src/pagos` o `npx jest --maxWorkers=1 src/__tests__/pagosInquilino.test.tsx`; `npx jest --listTests <ruta>` muestra qué archivos casan).
  - No corras la suite completa ni `npx expo-doctor` en B/C/D: eso lo hace el carril A al integrar.

### (h) Antes del commit
Corre `verificar-zona.ps1` con tu zona y pega la salida en el reporte. Desde tu carpeta de carril (`carriles\mobile-<carril>`):

```powershell
powershell -ExecutionPolicy Bypass -File ..\..\_herramientas\verificar-zona.ps1 -Carpeta . -Permitidos "app/(inquilino)/mi-contrato/**","src/pagos/**"
```

Termina con código 1 si hay algún archivo `FUERA DE ZONA`: corrígelo (revierte o conviértelo en PETICIÓN DE CAMBIO) antes de hacer commit. El dueño de los compartidos agrega `-Dueno`.

### (i) Lo que B/C/D nunca hacen
Nunca corren Expo/Metro (`npx expo start`, `npm start`, `npm run android`) ni hacen push, merge o force-push (eso es de Jesús, con `integrar.ps1`).

## Trabajo en la nube
Desde ahora cada entrega se hace en una sesión en la nube (Ubuntu, Node 22) y llega como un PR a `main`; el CI de `.github/workflows/ci.yml` (tsc, lint, jest) reemplaza la integración local. Lo de «Trabajo en paralelo» (carriles, `carril.ps1`, `verificar-zona.ps1`, `integrar.ps1`, rutas `C:\…`) **vale solo en el PC**.
- **Dependencias:** el hook SessionStart (`.claude/settings.json`) corre `scripts/instalar-dependencias.sh`, que solo actúa si `CLAUDE_CODE_REMOTE=true` y hace `npm ci` solo si cambió `package.json`, `package-lock.json` o el propio script.
- **Modo autónomo:** no preguntar ni esperar confirmaciones. Ante una duda, decidir lo más conservador (lo que cambie menos y no rompa nada) y anotarlo en «Dudas» del reporte.
- **Reporte:** `docs/reportes/<código>.md` dentro de la rama, con el formato de siempre.
- **Antes de subir:** `npx tsc --noEmit`, `npm run lint` y `npx jest --maxWorkers=2` (suite completa).
- **Zona:** comprobarla con `git diff --stat origin/main...HEAD` contra la lista del prompt (`verificar-zona.ps1` es solo para el PC).
- **Git:** nunca push a `main` ni merge; solo la rama de la tarea. Si la rama queda vieja: `git merge origin/main`, resolver y volver a probar.
