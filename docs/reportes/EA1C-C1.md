# EA1C · Fase C1 — la app con el servidor dormido

Rama `feat/ea1-etapas-1-3`, etiqueta `ea1c-c1`. Sin push ni merge. Todo se probó contra un borde de Render de mentira
(`src/pruebas/borde.ts`): **ninguna prueba tocó producción ni un servicio real, y no se abrió la app en un teléfono.**

## 1. Qué causaba el problema

Las líneas son del código de antes (commit `fb388e0`).

| Dónde | Qué pasaba |
|---|---|
| `src/api/cliente.ts:385` (también `:531` y `:561`) | Cualquier respuesta, incluido el 429 del borde, contaba como «el servidor contestó»: el siguiente intento bajaba de 60 s a 20 s, justo mientras despertaba. |
| `src/api/errores.ts:247` | Todo 429 se traducía a «Demasiados intentos seguidos», viniera del servidor o del borde. |
| `src/asistente/errores.ts:42` | Lo mismo en el chat, con un 429 sin código. |
| `src/consultas/cliente-consultas.ts:14` | Un 4xx nunca se reintenta. El 429 del borde caía ahí: la pantalla quedaba en error y no cargaba sola. Un 502 o 503 se repetía dos veces, cada consulta por su lado. |
| Cada bloque de pantalla | Mostraba su propio error: en Pagos salía dos veces a la vez. |
| `src/componentes/v6/pagos/MesAMes.tsx:55` | Pagos pedía un estado de cuenta por persona, hasta 12 a la vez, además de lo suyo. |
| «Avisos al celular» | No era un esqueleto infinito: esperaba en silencio hasta 60 s por intento, sin decir nada. |

## 2. Qué cambió

**Base**
- `src/api/conexion.ts` (nuevo): si el servidor está despierto, uno solo para toda la app; una sola pregunta, con pausas de 5, 10, 15, 20, 25, 25… s y tope de 2 minutos.
- `src/api/alAbrir.ts` (nuevo) y `app/_layout.tsx`: la pregunta al abrir.
- `src/api/cliente.ts`: quién contestó, `ErrorDespertando`, qué se reenvía solo, máximo 6 a la vez (las subidas no cuentan).
- `src/api/errores.ts`, `src/asistente/errores.ts`: «Demasiados intentos seguidos» solo con `DEMASIADAS_SOLICITUDES`.
- `src/consultas/cliente-consultas.ts`, `src/consultas/conexion.ts`: las consultas no repiten lo que ya esperó el cliente; lo que falló se vuelve a pedir junto.
- `useEnvio`, `useAccionContrato`, `recibos`, `useSubidaDeFotos`, `lecturaComprobante`: usan la misma regla de «pudo haber llegado».

**Lo que se ve**
- `MarcoConexion.tsx` y `MensajeConexion.tsx` (nuevos, en `src/componentes/v6/`): los bloques le cuentan a `Pantalla` cómo están y ella lo dice una sola vez, en el centro o en una barra.
- `Pantalla`, `Esqueleto`, `ErrorConReintento`, `AvisoSinConexion`, `Boton`, `HojaInferior`, `PantallaEntrar`: conectados a eso.
- Las pantallas y los componentes que cargan algo: solo se les agregó `que="…"` («No pudimos traer **tus contratos**») y, donde faltaba, `AvisoSinConexion`. En `inmuebles`, `inmueble/[id]` y `[unidadId]`, además, los datos ya no se borran si falla el refresco.
- `PantallaConectando.tsx` se borró: era el mensaje viejo.

**Pagos**
- `pisos.ts` y `MesAMes.tsx`: Mes a mes sale de tres listas que la pestaña ya pedía (contratos, Panel y pagos por revisar).
- `src/pagos/presentacion.ts`: se quitaron `titularCuaderno`, `estadoDePiso` y `mesesRecientes`, que solo usaba esa vista.

**Pruebas**
- Nuevas: `ea1cCliente`, `ea1cDormido`, `ea1cCaida`, `ea1cPantallas` y `marcoConexion`, con apoyo en `src/pruebas/` (`borde.ts`, `app.tsx`, `datosApp.ts`, `destinos.tsx`).
- Las existentes que esperaban el comportamiento viejo se actualizaron: «No hay conexión a internet» + «Reintentar» pasa a «No pudimos traer…» + «Probar otra vez»; un 429 sin código ya no es «Demasiados intentos»; los tiempos de espera del cliente; Mes a mes.
- `ea1Reparto` («por personas») falló dos veces dentro de la suite completa y pasó sola: tenía una espera fija de 20 ms para tres consultas. Ahora espera a que aparezca el dato.

### Un cambio de aspecto que hay que mirar
El punto 8 pide no consultar un estado de cuenta por persona, y sin él Mes a mes **ya no puede dibujar todo lo de antes**:
muestra ventanas solo de los meses que se deben o están por revisar (no de los pagados ni de los que vienen), y quien no
ha pagado nunca pero tampoco debe sale «Al día» en vez de «Aún sin pagos». El mes a mes completo sigue al tocar a la persona.

## 3. En rojo y en verde

**Rojo, con el código de antes**

```text
$ npx jest src/__tests__/ea1cCliente.test.ts
FAIL src/__tests__/ea1cCliente.test.ts
  ● el servidor dormido › tres 429 del borde y un 502 con HTML: la lectura espera y llega con los datos
    expect(received).toEqual(expected) // deep equality
    - Expected  - 5
    + Received  + 1
      Object {
    +   "error": [ErrorApi: Error 429],
        "listo": true,
    -   "valor": Array [
    -     Object {
    -       "id": "c1",
    -     },
    -   ],
      }
      35 |     const contratos = seguir(crear().get('/contratos'));
      36 |     await pasar(120);
    > 37 |     expect(contratos).toEqual({ listo: true, valor: [{ id: 'c1' }] });
         |                       ^
      38 |   });
      39 |
      40 |   it('un 429 del borde no se cuenta como «demasiados intentos»', async () => {
  ● el servidor dormido › un 429 del borde no se cuenta como «demasiados intentos»
    expect(received).not.toMatch(expected)
    Expected pattern: not /Demasiados intentos/
    Received string:      "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo."
      43 |     await pasar(130);
      44 |     expect(contratos.listo).toBe(true);
    > 45 |     expect(mensajeDeError(contratos.error)).not.toMatch(/Demasiados intentos/);
         |                                                 ^
      46 |   });
      47 |
      48 |   it('«Demasiados intentos seguidos» sale con el código del servidor', async () => {
Test Suites: 1 failed, 1 total
Tests:       2 failed, 1 passed, 3 total
Snapshots:   0 total
Time:        1.994 s, estimated 7 s
Ran all test suites matching src/__tests__/ea1cCliente.test.ts.

$ npx jest src/__tests__/ea1cDormido.test.tsx   (de cada fallo repetido solo va el primero completo)
FAIL src/__tests__/ea1cDormido.test.tsx (7.532 s)
  ● panel con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
    expect(received).toEqual(expected) // deep equality
    - Expected  - 2
    + Received  + 5
      Object {
    -   "errores": Array [],
    -   "mensajes": 1,
    +   "errores": Array [
    +     "Demasiados intentos seguidos. Espera un momento e inténtalo de nuevo.",
    +     "Reintentar",
    +   ],
    +   "mensajes": 0,
      }
      40 |     const { raiz } = await abrirApp(destino);
      41 |     await pasar(3);
    > 42 |     expect({ mensajes: veces(raiz, CONECTANDO), errores: errores(raiz) }).toEqual({
         |                                                                           ^
      43 |       mensajes: 1,
      44 |       errores: [],
      45 |     });
  ● inmuebles con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● pagosArrendador con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● contratos con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● cuentaArrendador con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● miPanel con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● misPagos con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● arreglos con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● cuentaInquilino con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● avisosArrendador con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
  ● avisosInquilino con el servidor dormido › un solo «Estamos conectando», y carga sola al despertar
Test Suites: 1 failed, 1 total
Tests:       11 failed, 11 total
Time:        7.936 s

$ npx jest src/__tests__/ea1cDormido.test.tsx -t "nadie contesta"
FAIL src/__tests__/ea1cDormido.test.tsx (7.359 s)
  ● «Avisos al celular» › arrendador: si nadie contesta no se queda en esqueleto
    expect(received).toEqual(expected) // deep equality
    - Expected  - 2
    + Received  + 2
      Object {
    -   "esqueletos": 0,
    -   "mensajes": 1,
    +   "esqueletos": 1,
    +   "mensajes": 0,
      }
      62 |     const { raiz } = await abrirApp(destino);
      63 |     await pasar(10);
    > 64 |     expect({ esqueletos: esqueletos(raiz).length, mensajes: veces(raiz, CONECTANDO) }).toEqual({
         |                                                                                        ^
      65 |       esqueletos: 0,
      66 |       mensajes: 1,
      67 |     });
  ● «Avisos al celular» › inquilino: si nadie contesta no se queda en esqueleto
Test Suites: 1 failed, 1 total
Tests:       2 failed, 11 skipped, 13 total
Time:        7.918 s, estimated 8 s
```

**Verde, con el cambio**

```text
PASS ea1cCaida.test.tsx  (34 de 34)
  ✓ sin sesión, con el servidor dormido la bienvenida no espera a nadie: ni mensaje ni error
  ✓ sin sesión, con el servidor dormido arrendador: entrar espera, lo dice una vez bajo el botón y entra al despertar
  ✓ sin sesión, con el servidor dormido inquilino: entrar espera, lo dice una vez bajo el botón y entra al despertar
  ✓ se cae a mitad de uso los datos se quedan, una barra lo dice una vez y se va sola al volver
  ✓ anotar un pago durante la caída con el 429 del borde se envía solo al despertar, una vez
  ✓ anotar un pago durante la caída con «502-atendida» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ anotar un pago durante la caída con «cortada-atendida» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ anotar un pago durante la caída con «502» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ anotar un pago durante la caída con «503» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ anotar un pago durante la caída con «504» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ anotar un pago durante la caída con «sin-red» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ anotar un pago durante la caída con «cuelga» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con el 429 del borde se envía solo al despertar, una vez
  ✓ reportar un pago durante la caída con «502-atendida» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con «cortada-atendida» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con «502» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con «503» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con «504» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con «sin-red» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ reportar un pago durante la caída con «cuelga» no se reenvía solo; repetirlo lleva la misma clave y queda un pago
  ✓ no vuelve en 2 minutos sin nada a la vista: el mensaje del centro
  ✓ no vuelve en 2 minutos varios bloques fallan a la vez: un solo mensaje
  ✓ no vuelve en 2 minutos quien vive ahí
  ✓ no vuelve en 2 minutos con datos a la vista: se quedan, con una barra y «Probar otra vez»
  ✓ el límite de verdad «Demasiados intentos seguidos» sale con DEMASIADAS_SOLICITUDES, y no se insiste
  ✓ con el servidor despierto panel: 5 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto inmuebles: 5 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto pagosArrendador: 4 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto contratos: 4 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto cuentaArrendador: 3 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto miPanel: 9 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto misPagos: 6 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto arreglos: 3 peticiones, sin preguntar ni esperar
  ✓ con el servidor despierto cuentaInquilino: 3 peticiones, sin preguntar ni esperar
PASS ea1cCliente.test.ts  (21 de 21)
  ✓ el servidor dormido tres 429 del borde y un 502 con HTML: la lectura espera y llega con los datos
  ✓ el servidor dormido un 429 del borde no se cuenta como «demasiados intentos»
  ✓ el servidor dormido «Demasiados intentos seguidos» sale con el código del servidor
  ✓ una sola llamada para despertarlo diez pantallas piden a la vez: pregunta una, sin token, con las pausas acordadas; las demás esperan
  ✓ una sola llamada para despertarlo a los 2 minutos se cansa, y lo siguiente vuelve a preguntar
  ✓ una sola llamada para despertarlo despierto: ni pregunta ni espera; tras 10 minutos sin respuesta vuelve a preguntar
  ✓ una sola llamada para despertarlo nunca van más de 6 a la vez, y todas llegan
  ✓ qué se reenvía solo una lectura, con «429»
  ✓ qué se reenvía solo una lectura, con «502»
  ✓ qué se reenvía solo una lectura, con «503»
  ✓ qué se reenvía solo una lectura, con «504»
  ✓ qué se reenvía solo una lectura, con «sin-red»
  ✓ qué se reenvía solo una lectura, con «cuelga»
  ✓ qué se reenvía solo una escritura con el 429 del borde: llega una vez
  ✓ qué se reenvía solo una escritura con «502»: sale una sola vez y se dice que pudo quedar
  ✓ qué se reenvía solo una escritura con «503»: sale una sola vez y se dice que pudo quedar
  ✓ qué se reenvía solo una escritura con «504»: sale una sola vez y se dice que pudo quedar
  ✓ qué se reenvía solo una escritura con «sin-red»: sale una sola vez y se dice que pudo quedar
  ✓ qué se reenvía solo una escritura con «cuelga»: sale una sola vez y se dice que pudo quedar
  ✓ qué se reenvía solo una escritura con «502-atendida»: sale una sola vez y se dice que pudo quedar
  ✓ qué se reenvía solo una escritura con «cortada-atendida»: sale una sola vez y se dice que pudo quedar
PASS ea1cDormido.test.tsx  (13 de 13)
  ✓ panel con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ inmuebles con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ pagosArrendador con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ contratos con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ cuentaArrendador con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ miPanel con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ misPagos con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ arreglos con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ cuentaInquilino con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ avisosArrendador con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ avisosInquilino con el servidor dormido un solo «Estamos conectando», y carga sola al despertar
  ✓ «Avisos al celular» arrendador: si nadie contesta no se queda en esqueleto
  ✓ «Avisos al celular» inquilino: si nadie contesta no se queda en esqueleto
PASS ea1cPantallas.test.tsx  (109 de 109)
  ✓ las 109 pantallas de app/(arrendador) y app/(inquilino), una prueba por cada una (el chat de cada rol no carga nada al abrir: ahí se comprueba que no salga ningún mensaje)
PASS marcoConexion.test.ts  (11 de 11)
  ✓ carga normal
  ✓ nada a la vista y el servidor dormido
  ✓ un bloque falló y otro sigue esperando
  ✓ fallaron todos
  ✓ con datos, mientras despierta
  ✓ con datos, y algo no llegó
  ✓ con datos y sin señal
  ✓ un formulario, mientras despierta
  ✓ entrar: lo dice su botón
  ✓ un formulario sin novedad
  ✓ nombra lo primero que falló, de arriba abajo
Test Suites: 5 passed, 5 total
Tests:       188 passed, 188 total
Time:        27.589 s
```

Qué cubre cada criterio:

| Criterio | Prueba |
|---|---|
| Un solo mensaje y carga sola, en los dos roles | `ea1cDormido` (pestañas) y `ea1cPantallas` (las 109 pantallas de los dos roles) |
| Entrar mientras despierta | `ea1cCaida` › sin sesión |
| Pagar o anotar durante la caída no duplica | `ea1cCaida` › anotar / reportar, con 429, 502, 503, 504, red cortada, sin respuesta y dos casos en que **sí llegó** y se perdió la respuesta |
| 2 minutos, un mensaje, «Probar otra vez» pide todo | `ea1cCaida` › no vuelve en 2 minutos |
| «Demasiados intentos seguidos» solo con su código | `ea1cCaida` › el límite de verdad; `ea1cCliente`; `acceso` |
| Ninguna en esqueleto | `ea1cPantallas` y `ea1cDormido` › Avisos al celular |
| Despierto, nada de más | `ea1cCaida` › con el servidor despierto; `ea1cCliente` |

## 4. Peticiones al abrir cada pestaña

Con 3 arriendos y el servidor despierto. `ea1cCaida` deja fijos los números de después.

| Pestaña | Antes | Después |
|---|---|---|
| Arrendador · Inicio | 5 | 5 |
| Arrendador · Inmuebles | 5 | 5 |
| **Arrendador · Pagos** | **7** (4 + una por persona, hasta 12 más) | **4** (contratos, panel, pagos por revisar, perfil) |
| Arrendador · Contratos | 4 | 4 |
| Arrendador · Cuenta | 3 | 3 |
| Inquilino · Inicio | 9 | 9 |
| Inquilino · Mis pagos | 6 | 6 |
| Inquilino · Arreglos | 3 | 3 |
| Inquilino · Cuenta | 3 | 3 |

Inmuebles y Contratos no pedían nada por persona. Aparte, al abrir la app sale una petición a `GET /legal/politica/version`.

## 5. Los tres comandos

```text
$ npm run lint
> rentcheck-mobile@1.0.0 lint
> expo lint

env: load .env
env: export EXPO_PUBLIC_API_URL
(salida 0, sin errores ni avisos)

$ npx tsc --noEmit
(sin salida, código 0)

$ npx jest --maxWorkers=3
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
Test Suites: 195 passed, 195 total
Tests:       3945 passed, 3945 total
Snapshots:   0 total
Time:        237.642 s

$ npm test
Test Suites: 17 failed, 178 passed, 195 total
Tests:       130 failed, 3789 passed, 3919 total
Snapshots:   0 total
Time:        490.518 s
```

**`npm test` a secas falla en este PC, y ya fallaba antes de este cambio.** Sin límite de procesos el equipo no da abasto:
con el código de antes fueron 104 fallidas de 3750 (14 suites) y ahora 130 de 3919 (17 suites), con tiempos agotados y
errores al leer archivos que sí existen. Esas mismas 17 suites pasan con `--maxWorkers=3` (327 de 327), que es como lo
pide `AGENTS.md` para la carpeta principal; ahí el código de antes daba 190 suites y 3766 pruebas en verde.

El aviso «A worker process has failed to exit gracefully» sale solo en la corrida completa. Repartida en cuatro grupos
(las mismas 3945 pruebas) no aparece. No se sabe si ya salía antes.

## 6. Sin probar o con duda

- **No se probó en un teléfono ni contra Render.** El borde de mentira se hizo con lo que dice el encargo; si Render contesta distinto, no se vería aquí.
- **`AGENTS.md` quedó sin cambiar** en `ea1c-c1`. Resuelto en «Ajustes».
- **La pregunta al abrir cuesta una petición aunque el servidor esté despierto**: al abrir no se sabe si lo está. No frena nada si contesta rápido, pero las primeras lecturas esperan esa respuesta.
- **Sin internet**, una lectura también esperaba los 2 minutos antes de «No pudimos traer…». Resuelto en «Ajustes».
- **Mes a mes** cambió de contenido (sección 2).
- El límite de 100 peticiones por minuto no se probó con carga; solo se contó lo que pide cada pestaña.

### Recorrido para el teléfono
1. Con el servidor dormido (15 minutos sin uso), abrir la app con sesión: a los 2 s, un solo «Estamos conectando», y la pantalla carga sola. Repetir en los dos roles.
2. Cerrar sesión, dejar dormir el servidor y entrar: el botón dice «Conectando…», con el mensaje debajo, y entra sin tocar nada más.
3. Con Pagos abierta, activar el modo avión y refrescar: los datos se quedan, con una barra arriba. A los 2 minutos sale «Probar otra vez»; quitar el modo avión y tocarlo.
4. Anotar un pago con el modo avión: dice que no se sabe si quedó. Quitarlo y repetir: queda **un** pago.
5. Abrir «Avisos al celular» con el servidor dormido: no se queda en esqueleto.

### Texto propuesto para `AGENTS.md` (ya aplicado, ver «Ajustes»)
Reemplaza la línea «La primera petición puede tardar hasta 60 s (Render dormido): mostrar "Conectando con el servidor…".» por:

```markdown
- Quién contestó (src/api/cliente.ts): el servidor, si es 2xx o trae JSON con `statusCode` y `codigo`. Un 429, 502, 503 o 504 sin eso es del borde de Render (dormido o despertando): `ErrorDespertando`, nunca «Demasiados intentos seguidos», que sale solo con `DEMASIADAS_SOLICITUDES`.
- Una sola petición pregunta si ya despertó (src/api/conexion.ts) y las demás esperan. Nadie más sondea, repite ni pone su propio tiempo de espera.
- Se reenvían solas las lecturas y, de las escrituras y subidas, solo las que devolvió el 429 del borde. Con 502, 503, 504, tiempo agotado o red cortada una escritura pudo quedar: no se reenvía sola; la persona repite con la misma Idempotency-Key.
- Ninguna pantalla muestra su propio error de conexión: usa `Esqueleto`, `ErrorConReintento` (con `que`) y `AvisoSinConexion` dentro de `Pantalla`, que decide y lo dice una sola vez (src/componentes/v6/MarcoConexion.tsx). `useConectando` es para lo que no carga con esas piezas.
- Una lista no pide algo por cada persona: con muchos contratos son muchas peticiones a la vez.
```

## Ajustes (etiqueta `ea1c-c1b`)

Los tres ajustes de la revisión de C1. Igual que antes, todo se probó con la red y el borde de mentira: **ni teléfono, ni
Render, ni producción.**

### Qué cambió

1. **`AGENTS.md`**: el texto propuesto, tal cual. El permiso automático lo bloqueó una vez más y se aplicó cuando la
   persona lo aprobó en el chat.
2. **`package.json`**: `npm test` corre `jest --maxWorkers=3`.
3. **Sin internet**: a la segunda pregunta seguida que la red rechaza (a los 5 s, más lo que tarde el teléfono en rechazarlas) sale «Parece que no tienes
   internet» con «Probar otra vez».
   - `src/api/conexion.ts` y `src/api/cliente.ts`: cuentan solo la petición rechazada por la red. Un tiempo agotado o una
     respuesta del borde ponen la cuenta en cero.
   - Se sigue preguntando por detrás, también pasados los 2 minutos (cada 25 s). Al volver la red carga solo, en 25 s o
     menos si el servidor está despierto. Si está dormido, pasa a «Estamos conectando» y sus 2 minutos empiezan ahí.
   - «Probar otra vez» pregunta en ese momento, sin esperar la pausa. Mientras prueba se ve «Estamos conectando».
   - `MarcoConexion`, `MensajeConexion`, `Pantalla`, `Esqueleto`, `ErrorConReintento`: el mensaje en el centro, en la
     barra si ya hay datos, o debajo del botón en Entrar. El chat lo dice en su burbuja.
   - `src/consultas/conexion.ts` y `cliente-consultas.ts`: lo leen y vuelven a pedir lo que falló cuando vuelve la red.

**No cambió qué se reenvía solo.** Una escritura que salió y se cortó sigue sin repetirse. Una que todavía no salió espera
hasta 2 minutos, como en C1, y si no hay red dice que no se envió. Esos 2 minutos empiezan otra vez si vuelve
la red o se toca «Probar otra vez».

### Rojo, con el código de `ea1c-c1`

De cada fallo repetido solo va el primero completo. Las 6 que pasan son las que comprueban que con el borde **no** se diga
que falta internet.

```text
$ npx jest src/__tests__/ea1cSinInternet.test.tsx
FAIL src/__tests__/ea1cSinInternet.test.tsx (17.886 s)
  ● panel sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
    expect(received).toEqual(expected) // deep equality
    - Expected  - 3
    + Received  + 3
      Object {
    -   "botones": 1,
    -   "otros": 0,
    -   "sinInternet": 1,
    +   "botones": 0,
    +   "otros": 1,
    +   "sinInternet": 0,
      }
      45 |     const { raiz } = await abrirApp(destino);
      46 |     await pasar(14);
    > 47 |     expect(dice(raiz)).toEqual(UNA_VEZ);
         |                        ^
      48 |     borde.despertar();
      49 |     await pasar(26);
      50 |     expect(textosDe(raiz)).toContain(destino.cargada);
  ● inmuebles sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● pagosArrendador sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● contratos sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● cuentaArrendador sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● miPanel sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● misPagos sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● arreglos sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● cuentaInquilino sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● avisosArrendador sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● avisosInquilino sin internet › lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ● la red vuelve tarde › pasados los 2 minutos lo sigue diciendo una vez, y carga sola
  ● la red vuelve tarde › a los 100 s, con el servidor dormido: pasa a «Estamos conectando» y carga sola
  ● la red vuelve tarde › a los 300 s, con el servidor dormido: pasa a «Estamos conectando» y carga sola
  ● con datos en pantalla › los datos se quedan y lo dice la barra; al volver se va sola
  ● entrar › arrendador: lo dice debajo del botón, y entra al volver la red, con un solo envío
  ● entrar › inquilino: lo dice debajo del botón, y entra al volver la red, con un solo envío
  ● «Probar otra vez» › pregunta en ese momento, sin esperar la pausa
  ● «Probar otra vez» › si sigue sin red, muestra que lo está intentando y lo vuelve a decir
Test Suites: 1 failed, 1 total
Tests:       19 failed, 6 passed, 25 total
Time:        18.958 s
```

### Verde

Las pruebas de `ea1cCaida`, `ea1cCliente` y `ea1cDormido` pasan sin tocarlas. `ea1cPantallas` ahora abre las 109 pantallas
dos veces: con el servidor dormido y sin internet. Las dos de «donde no hay una Pantalla que lo diga» se agregaron después
del cambio: no se vieron en rojo.

```text
PASS ea1cCaida.test.tsx  (34 de 34)
PASS ea1cCliente.test.ts  (21 de 21)
PASS ea1cDormido.test.tsx  (13 de 13)
PASS ea1cPantallas.test.tsx  (218 de 218)
PASS ea1cSinInternet.test.tsx  (27 de 27)
  ✓ panel sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ inmuebles sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ pagosArrendador sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ contratos sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ cuentaArrendador sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ miPanel sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ misPagos sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ arreglos sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ cuentaInquilino sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ avisosArrendador sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ avisosInquilino sin internet lo dice antes de 15 s, una vez, y al volver la red carga sin tocar nada
  ✓ la red vuelve tarde pasados los 2 minutos lo sigue diciendo una vez, y carga sola
  ✓ la red vuelve tarde a los 100 s, con el servidor dormido: pasa a «Estamos conectando» y carga sola
  ✓ la red vuelve tarde a los 300 s, con el servidor dormido: pasa a «Estamos conectando» y carga sola
  ✓ con datos en pantalla los datos se quedan y lo dice la barra; al volver se va sola
  ✓ entrar arrendador: lo dice debajo del botón, y entra al volver la red, con un solo envío
  ✓ entrar inquilino: lo dice debajo del botón, y entra al volver la red, con un solo envío
  ✓ donde no hay una Pantalla que lo diga el chat lo dice en su burbuja y manda la pregunta, una vez, al volver la red
  ✓ donde no hay una Pantalla que lo diga una lista que carga suelta (en una hoja) lo dice ella misma
  ✓ «Probar otra vez» pregunta en ese momento, sin esperar la pausa
  ✓ «Probar otra vez» si sigue sin red, muestra que lo está intentando y lo vuelve a decir
  ✓ cuándo NO es falta de internet con «429» no lo dice nunca
  ✓ cuándo NO es falta de internet con «502» no lo dice nunca
  ✓ cuándo NO es falta de internet con «503» no lo dice nunca
  ✓ cuándo NO es falta de internet con «504» no lo dice nunca
  ✓ cuándo NO es falta de internet con «cuelga» no lo dice nunca
  ✓ cuándo NO es falta de internet una falla de red suelta entre respuestas del borde tampoco cuenta
PASS marcoConexion.test.ts  (18 de 18)
Test Suites: 6 passed, 6 total
Tests:       331 passed, 331 total
Time:        29.408 s
```

### Los tres comandos

```text
$ npm run lint
> rentcheck-mobile@1.0.0 lint
> expo lint

env: load .env
env: export EXPO_PUBLIC_API_URL
salida 0

$ npx tsc --noEmit
salida 0

$ npm test
> jest --maxWorkers=3
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.
Test Suites: 196 passed, 196 total
Tests:       4088 passed, 4088 total
Snapshots:   0 total
Time:        218.309 s, estimated 248 s
salida 0
```

### Dudas

- **Hay internet pero no se llega al servidor** (un DNS o un wifi que bloquea la dirección): la app ve lo mismo que sin red
  y dirá «Parece que no tienes internet». Por eso dice «parece».
- **Los 15 segundos dependen de que el teléfono rechace la petición enseguida**, como en modo avión. Con una señal muy
  mala que no rechaza sino que se queda callada, cuenta como tiempo agotado y sigue «Estamos conectando».
- **El texto de apoyo es mío**: «Revisa el wifi o los datos del celular. Cuando vuelva, seguimos solos.» El encargo solo
  daba el título y el botón.
- **El aviso «A worker process has failed to exit gracefully» sigue saliendo** en la corrida completa, con salida 0. No se
  buscó más la causa.

### Para probar en el teléfono

1. Modo avión y abrir la app con sesión: antes de 15 s, un solo «Parece que no tienes internet». Quitar el modo avión sin
   tocar nada: carga sola. En los dos roles.
2. Lo mismo con Pagos ya abierta, refrescando: los datos se quedan y lo dice la barra.
3. Modo avión, abrir la app sin sesión y entrar: lo dice debajo del botón. Al quitarlo, entra.
4. Dejarla 5 minutos en modo avión y quitarlo: carga sola.
