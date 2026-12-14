# RD5-2-c — Terminar y verificar Bienvenida e Ingreso v5

Rama: `claude/eager-rubin-pftul8` (la que asignó el entorno), creada desde `origin/feat/rd5-2-acceso` (498adf4) y fusionada con `origin/main` (5d21bdb, CI de N0 + Mis pagos) sin conflictos.

## 1. Resumen
El trabajo de Codex ya estaba bien hecho; lo único roto eran las pruebas. Una sola causa (temporizadores falsos mal configurados en `accesoRediseno.test.tsx`) colgaba esa suite y arrastraba al resto. Con eso corregido, las 4 suites de acceso pasan dos veces seguidas (88 pruebas) y la suite completa pasa (175 suites, 3154 pruebas). Se actualizó el texto de bienvenida en `apkDemo` y `pantallas`, y el rol del enlace «Galería v5» en `galeriaV5.test.tsx`. No se cambió código de la app.

## 2. Causa real de cada falla de prueba
- **`accesoRediseno.test.tsx` (se colgaba, también en CI sería fatal).** El caso del carrusel usaba `jest.useFakeTimers()` sin opciones: eso también falsea `queueMicrotask`, `setImmediate` y `nextTick`, de los que dependen los `await` de `renderizarPantalla` y la limpieza de `afterEach`. Cualquier prueba posterior del archivo dejaba el proceso colgado (un worker quedó al 99 % de CPU). Lo comprobé con casos mínimos: bastaba una prueba con `useFakeTimers()` plano + otra después, aun sin el carrusel. Arreglo: `jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'setImmediate', 'nextTick'] })`, igual que `inmuebleDetalle.test.tsx` y `unidadesPantallas.test.tsx`. Sin subir timeouts ni aflojar nada.
- **`loginE2b.test.tsx` (timeout y `act()` solapados).** El archivo no cambió respecto a main y su código no usa temporizadores. Pasa solo, 2 veces en serie, y en frío (`--no-cache`, 4 workers). Mi conclusión (no reproducible por sí sola): los fallos de Codex fueron colaterales de la suite colgada de arriba, que consumía CPU del mismo run. Tras arreglar la causa, 4 corridas más salieron verdes. Si reaparece, sería inestabilidad real que hoy no puedo reproducir.
- **`activacion.test.tsx` (`setCustomSourceTransformer`).** Ya no ocurre: el doble de `Image` que borraba la propiedad estática fue quitado por Codex y la suite carga y pasa (36 pruebas).
- **`acceso.test.tsx`:** pasa (14), sin cambios.
- **`galeriaV5.test.tsx` (falló en la suite completa, no estaba en el reporte de Codex).** Buscaba el enlace «Galería v5» con `accessibilityRole === 'link'`; la bienvenida v5 usa `BotonTexto`, cuyo rol es `button`. Cambio de estructura, no de lógica: se cambió el rol buscado a `'button'`.

## 3. Revisión contra la especificación
- No se inventan datos: **cumple** (textos fijos de diseño; los datos del contrato en la activación salen de la API: nombre, unidad, dirección).
- Lógica de sesión, servicios, esquemas y mensajes sin cambios: **cumple** (el diff no toca `src/sesion`, `src/api` ni esquemas).
- Piezas v5 en `src/componentes/v5/acceso/**`: **cumple**.
- Sin Reanimated: **cumple** (`Animated` con `useNativeDriver: true`; sin imports de reanimated).
- Carrusel con «Reducir movimiento»: **cumple** (no avanza solo, no anima y oculta el botón de pausa si se pidió reducir; mientras no se conoce la preferencia tampoco avanza).
- Pausa y accesibilidad del carrusel: **cumple** (botón «Pausar fotos»/«Reanudar fotos», gesto de deslizar, acciones de accesibilidad siguiente/anterior, `alt` de cada foto, «Foto n de 3»).
- Temporizador limpiado al desmontar: **cumple** (el `setTimeout` y la animación se cancelan en el retorno del efecto).
- Tipo de documento solo cédula: **cumple** (las pantallas de ingreso y registro no tienen selector de documento).
- Entradas de desarrollo solo con `__DEV__`: **cumple** (Diagnóstico, Galería y Galería v5; probado en `accesoRediseno`, `apkDemo`, `galeriaV5`).
- Envío doble bloqueado: **cumple** (`useEnvioExclusivo` en login, registro y activación; `enCurso` en el código).
- «Pegar código» solo llena el campo y no envía: **cumple** (`pegar()` solo llama a `cambiarCodigo`; ignora el portapapeles si se editó mientras tanto).
- **Diferencias con la maqueta que NO se corrigieron** (decisión conservadora, ver Dudas): diseño de la bienvenida con foto a pantalla completa y degradado en vez de foto arriba + panel crema; textos por foto distintos a los de la maqueta (los pidió el encargo); botones ámbar en lugar de tarjetas tinta; enlace «Elegir rol» en vez de «Ya tengo cuenta · Entrar»; el ingreso son pantallas separadas (`login-arrendador`, `login-inquilino`, `activar`) y no una sola con selector «Con correo / Con código»; el botón del código dice «Abrir mi contrato» (maqueta: «Ver mi contrato»).

## 4. Archivos tocados (`git diff --stat origin/main...HEAD`)
Incluye el trabajo de Codex y el mío. Míos: `src/__tests__/accesoRediseno.test.tsx`, `apkDemo.test.tsx`, `pantallas.test.tsx`, `src/componentes/v5/__tests__/galeriaV5.test.tsx`, `docs/reportes/N0.md`, este reporte. Todo cae en la zona (la prueba `galeriaV5` es la «otra prueba que falla por la estructura de la bienvenida»).

```
 app/(auth)/activar.tsx                           |   4 +-
 app/(auth)/activar/[codigo].tsx                  |   6 +-
 app/(auth)/index.tsx                             | 108 ++----
 app/(auth)/login-arrendador.tsx                  |  23 +-
 app/(auth)/login-inquilino.tsx                   |  25 +-
 app/(auth)/registro-arrendador.tsx               |  38 +--
 assets/bienvenida/{1,2,3}.jpg                    | Bin
 docs/reportes/N0.md                              |   2 +-
 src/__tests__/accesoRediseno.test.tsx            |  50 ++-
 src/__tests__/activacion.test.tsx                |  22 +-
 src/__tests__/apkDemo.test.tsx                   |   2 +-
 src/__tests__/pantallas.test.tsx                 |   2 +-
 src/componentes/v5/__tests__/galeriaV5.test.tsx  |   2 +-
 src/componentes/v5/acceso/** (8 archivos nuevos) | 965 +++
 23 files changed, 1101 insertions(+), 148 deletions(-)
```
(+ `docs/reportes/RD5-2-c.md`.)

## 5. Salidas
- `npx tsc --noEmit`: exit 0, sin salida.
- `npm run lint`: exit 0, sin avisos.
- 4 suites de acceso, corrida 1: 4 passed / 88 passed. Corrida 2: 4 passed / 88 passed.
- Suite completa (`EXPO_NO_DOTENV=1 CI=true npx jest --maxWorkers=2`): **175 suites / 3154 pruebas, todas pasan** (~49 s). Una corrida anterior, antes de arreglar `galeriaV5`, dio 174/175 y 3153/3154.
- `git fetch` al final: main no cambió; no hizo falta otro merge.

## 6. Pruebas existentes modificadas y por qué
- `accesoRediseno.test.tsx`: `useFakeTimers` con `doNotFake` (causa del cuelgue). Más lo que ya cambió Codex para el carrusel nuevo.
- `apkDemo.test.tsx`, `pantallas.test.tsx`: solo la expectativa del texto de bienvenida; se mantienen las aserciones de que Diagnóstico y Galería no aparecen en el APK.
- `galeriaV5.test.tsx`: rol `link` → `button` del enlace «Galería v5» (la bienvenida v5 usa `BotonTexto`).
- Sin `.skip/.only`, sin timeouts mayores, sin casos borrados.

## 7. Dudas y decisiones tomadas sin consultar
- **Rama:** el entorno asigna `claude/eager-rubin-pftul8` (ya fusionada en main por el PR #1). La reinicié desde `feat/rd5-2-acceso` + `origin/main`, así que el push es avance rápido.
- **Maqueta vs. implementación:** no rediseñé la bienvenida ni unifiqué el ingreso en una pantalla con selector. Cambia estructura y rutas, rompe pruebas que debo conservar y excede «terminar y verificar». Queda como decisión de Jesús si quiere acercarla más a `V5Bienvenida.dc.html`/`V5Ingreso.dc.html`.
- **Textos de la bienvenida:** se mantienen los de Codex (los que indica el encargo), aunque la maqueta trae otros.
- **`rol.tsx`:** «Elegir rol» sigue en la bienvenida; el LEEME dice que `rol.tsx` sale del flujo, pero no se toca (fuera de zona) y hay pruebas que lo cubren.
- **No pude confirmar** la causa original de los fallos de `loginE2b` en la máquina de Codex; ver sección 2.
- Aviso, no cambio: el proxy bloquea `cdp.expo.dev` (telemetría de Expo) durante lint/jest; no afecta resultados.

## 8. PETICIONES DE CAMBIO
Ninguna.

## 9. Recorrido en el celular
1. **Bienvenida:** abrir la app sin sesión. Se ve la primera foto (calle de ladrillo) con la frase «Cada mes, en una ventana: pagado, en revisión o vencido.» y tres ventanitas. Esperar ~6 s: cambia sola de foto. Tocar «Pausar fotos»: se detiene; «Reanudar fotos»: sigue. Deslizar a izquierda y derecha cambia de foto. Con «Reducir movimiento» activado en el teléfono: no hay botón de pausa ni avance automático. En el APK no deben verse Diagnóstico ni Galería.
2. **Arrendador:** tocar «Soy arrendador · Tengo inmuebles» → «Hola de nuevo.». Escribir correo y contraseña y tocar «Entrar»; tocar dos veces rápido solo envía una vez. Probar un error (contraseña mala) y ver el aviso. Probar «Olvidé mi contraseña» y «Crea tu cuenta» (registro con 4 campos, botón «Crear cuenta» abajo).
3. **Inquilino con código:** volver y tocar «Soy inquilino · Tengo un código». Copiar un código RC-XXXX-XXXX en el portapapeles y tocar «Pegar código»: llena el campo y **no** envía. Tocar «Abrir mi contrato»: valida con el servidor. Con un código mal formado debe avisar el formato sin llamar al servidor.
4. **Activación:** con un código válido aparece «Hola, <nombre>» con unidad y dirección; escribir correo, contraseña y confirmación y tocar «Crear mi cuenta». Si el servidor pide verificar el correo, va a esa pantalla. Si el correo ya tiene cuenta, aparece «Ya tienes una cuenta» → «Iniciar sesión», que agrega el código al entrar. También probar el enlace `rentcheck://activar/<codigo>`: muestra el código escrito y no lo envía solo.
