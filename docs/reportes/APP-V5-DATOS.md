# APP-V5-DATOS — cinco datos del backend en la app

- Carril A, repositorio `rentcheck-mobile`, rama `feat/app-v5-datos`.
- Base común con `main`: `f7219a8`.
- Cinco commits de funcionalidad, en el orden del encargo, seguidos por el reporte.
- Se reutilizaron las piezas v5 y los esquemas generados existentes. No se regeneraron tipos, no se añadieron dependencias y no se modificó el backend. No se hizo push ni merge.

## 1. Cobrar

La pantalla renderiza toda la lista `panel.morosos`, en el orden que entrega el servidor. El teléfono sale de `moroso.telefono` y las ventanas se dibujan a partir de `moroso.periodos_detalle`. Tanto la carga como el refresco por deslizamiento consultan únicamente el panel. El aviso usa la comparación de `panel.mora.contratos` con el número de filas. La construcción del mensaje de WhatsApp, el horario, la lectura/escritura del registro diario, las marcas al volver de WhatsApp y la navegación a Ver pagos conservan su lógica.

**Archivos**

- `app/(arrendador)/cobrar.tsx`
- `src/inicio/cobrar.ts`
- `src/componentes/v5/inicio/FilaMoroso.tsx`
- `src/componentes/v5/inicio/__tests__/cobrar.test.tsx`

## 2. Ingresos por inmueble

El subtotal de cada inmueble y su barra se obtienen de los centavos mensuales que corresponden a los meses efectivamente visibles en el segmento seleccionado. La ceja usa el título de ese rango. Cuando cruza el año del panel, se usa `ingresos_anio_centavos` y «En <año>». La lista mantiene su orden, el límite inicial de cinco inmuebles y la acción Ver todos. La función pura `ingresosPorInmueble` concentra la suma y la decisión sobre el título.

**Archivos**

- `app/(arrendador)/ingresos.tsx`
- `src/componentes/v5/inicio/PorInmueble.tsx`
- `src/inicio/ingresos.ts` (función pura junto a los demás cálculos de rango).
- `src/inicio/__tests__/ingresos.test.ts`
- `src/__tests__/ingresosArrendador.test.tsx`

## 3. Unidad libre

Se toma `libre_desde` de la unidad correspondiente en `panel.ocupacion.unidades_detalle`. Aparece en la ficha de la unidad seleccionada del edificio y en el detalle de unidad, con `formatearFechaLarga`. Si llega null o no se dispone de ese dato, se omite la línea. El detalle de unidad reutiliza la consulta del panel y su caché con refresco al enfocar.

**Archivos**

- `app/(arrendador)/inmueble/[id]/index.tsx`
- `app/(arrendador)/inmueble/[id]/unidad/[unidadId].tsx`
- `src/componentes/v5/inmuebles/EdificioV5.tsx`
- `src/__tests__/inmuebleDetalle.test.tsx`
- `src/__tests__/unidadesPantallas.test.tsx`

## 4. Foto de la vivienda en Inicio del inquilino

La franja prioriza `detalle.data.unidad.foto_principal_url`, y usa las fotos que llegan con pagos cuando no está disponible. Al fallar la imagen se vuelve a pedir el recurso que corresponde, conservando el reintento único y el respaldo de ventanas apagadas de `FranjaFoto`. La URL vive en memoria. Los contratos para los que ya se solicitaba el detalle (activos y cerrados con deuda) aprovechan el dato nuevo; se conservó la política existente de consultas para los contratos programados, cancelados y cerrados sin deuda.

**Archivos**

- `src/componentes/v5/inquilino/InicioContrato.tsx`
- `src/componentes/v5/inquilino/__tests__/inicio.test.tsx`
- `src/api/inquilino.ts` (el tipo existente de detalle de contrato contenía solo el id de la unidad. Se sustituyó esa propiedad por el DTO generado `UnidadDeContratoDto`, que incluye la URL firmada).
- `src/__tests__/portalAcciones.test.tsx`, `src/__tests__/portalInquilino.test.tsx` y `src/mantenimiento/__tests__/mantenimiento.test.ts` (fixtures tipados afectados por el DTO generado, únicos cambios adicionales de pruebas fuera de Inicio).

## 5. Quitar foto de portada

Se agregó `quitarFotoPortada(id)` con DELETE a `/inmuebles/{id}/foto-portada`. Junto a Cambiar foto aparece Quitar foto cuando hay portada. Se usa `HojaInferior` con los componentes v5 Titular, Boton y BotonTexto. La confirmación bloquea el doble toque mediante una referencia sincrónica y el estado de carga. Al recibir el inmueble actualizado se actualizan las cachés y se invalidan inmuebles y panel. Si falla la petición, el dato de portada sigue en caché y la pantalla muestra el mensaje asociado al código de error.

**Archivos**

- `src/api/inmuebles.ts`
- `src/consultas/inmuebles.ts` (mutación e invalidación necesarias para refrescar detalle, lista y panel).
- `app/(arrendador)/inmueble/[id]/index.tsx`
- `src/api/__tests__/inmuebles.test.ts`
- `src/__tests__/inmuebleDetalle.test.tsx`

## Pruebas existentes modificadas y motivo

| Archivo | Motivo |
| --- | --- |
| `src/componentes/v5/inicio/__tests__/cobrar.test.tsx` | Datos del panel en lugar de respuestas de contrato y estado de cuenta. Se conserva la prueba de tope, ahora con 50 filas. La prueba anterior de fallo del detalle por fila queda sustituida por la comprobación de que esa petición ya no existe al montar ni al refrescar. Se conserva la prueba de teléfono ausente y todas las aserciones de mensaje, horario, registro diario, marcas y navegación. |
| `src/__tests__/ingresosArrendador.test.tsx` | Se completó el fixture mensual. La prueba de Por inmueble comprueba título y suma para 6, 3 y 12 meses, además de las aserciones anteriores de portada y Ver todos. |
| `src/inicio/__tests__/ingresos.test.ts` | Se agregaron cuatro casos de función pura (3, 6, 12 meses y cruce de año). Las aserciones anteriores siguen intactas. |
| `src/__tests__/inmuebleDetalle.test.tsx` | Fixture de unidad libre con fecha y aserción del texto completo; nuevas pruebas de portada ausente, cancelar, doble toque, refresco y error. Se espera el ciclo de notificación de React Query antes de comprobar el estado de carga. |
| `src/__tests__/unidadesPantallas.test.tsx` | El doble de API entrega el panel junto con los inmuebles y contratos. Se agregan casos de fecha presente y null, conservando los recorridos de navegación. |
| `src/componentes/v5/inquilino/__tests__/inicio.test.tsx` | El fixture de detalle incluye foto null. Se conserva la comprobación de foto por pagos y respaldo y se añade prioridad del detalle, caché en memoria y renovación única. |
| `src/__tests__/portalAcciones.test.tsx`, `src/__tests__/portalInquilino.test.tsx`, `src/mantenimiento/__tests__/mantenimiento.test.ts` | `foto_principal_url: null` en los fixtures de unidad del detalle, exigido por el DTO generado. Las aserciones siguen intactas. |
| `src/api/__tests__/inmuebles.test.ts` | Doble DELETE y una prueba nueva de ruta codificada y respuesta. |

## Recorrido manual en el teléfono

1. En Inicio del arrendador, abrir Cobrar con varios morosos. Verificar teléfono, meses y ventanas de parcial/vencido, cantidad de filas y aviso solo si quedan contratos fuera de la lista. Deslizar para refrescar. En horario permitido probar Escribir, volver, verificar Sigue y que no se repita el recordatorio diario; abrir Ver pagos. Revisar la indicación de horario fuera del permitido.
2. En Ingresos, cambiar entre 3 meses, 6 meses y Año. Comparar los totales de cada inmueble y el título. En un rango que incluya meses de diciembre y enero comprobar «En <año>» y total anual.
3. En un edificio seleccionar una unidad que haya quedado libre. Comprobar la fecha larga en la ficha y al entrar a la unidad. Abrir una con fecha null y verificar la ausencia de esa línea.
4. En Inicio de un inquilino con foto de unidad, comprobar la foto incluso antes del primer pago. Si no hay foto en el detalle, probar el respaldo de pagos. Una URL vencida debe generar un solo intento de renovación y, si vuelve a fallar, las ventanas apagadas.
5. Abrir un inmueble con portada, bajar a Foto de portada, tocar Quitar foto y Cancelar. Volver a abrir la hoja y confirmar. Comprobar el respaldo, que desaparezca la opción Quitar foto y que la lista y el panel se actualicen. Con un error del servidor, comprobar el mensaje y que se conserve la portada.

## Dudas y límites

- Se mantiene el alcance de las consultas existentes del detalle del inquilino. En una variante que no pide el detalle, se seguirá mostrando la foto de pagos si está disponible.
- El orden por inmueble y los límites de lista se conservan como venían del panel.
- El teléfono debe comprobarse con datos representativos y URLs firmadas reales. Las pruebas automatizadas simulan las respuestas del servidor.
- Los resultados de Git que figuran en este documento corresponden al estado anterior al commit del propio reporte, para que el reporte pueda quedar incluido en el commit final.

## Verificación

### TypeScript y lint

```text
> npx tsc --noEmit
(sin salida, código 0)

> npm run lint
> rentcheck-mobile@1.0.0 lint
> expo lint
(código 0)
```

Se ejecutó Expo con `EXPO_NO_DOTENV=1` para respetar la instrucción sobre .env.

### Primera ejecución completa de Jest

Resultado real antes de la espera añadida a la prueba nueva. Código 1.

```text
Summary of all failing tests
FAIL src/__tests__/inmuebleDetalle.test.tsx (5.485 s)
  ● Detalle: quitar la foto de portada › confirma una sola vez, refresca detalle, lista y panel, y muestra el respaldo

    expect(received).toContain(expected) // indexOf

    Expected value: "Quitando foto…"
    Received array: ["Bogotá · 1 unidad", "Calle 45 # 12-30", "Editar datos", "Unidades", "Toca una ventana", "Apto 302", "Apto 302", "Sin inquilino", "Apartamento · Residencial · canon base $ 1.800.000", "58.5 m² · 2 hab. · 2 baños", …]

      781 |     expect(mockQuitarFoto).toHaveBeenCalledTimes(1);
      782 |     expect(mockQuitarFoto).toHaveBeenCalledWith('i1');
    > 783 |     expect(textosDe(raiz)).toContain('Quitando foto…');
          |                            ^
      784 |     expect(imagenes(raiz).some((i) => i.props.source?.uri === conFoto.foto_portada_url)).toBe(true);
      785 |
      786 |     mockObtener.mockResolvedValue(sinFoto);

      at Object.toContain (src/__tests__/inmuebleDetalle.test.tsx:783:28)
      at asyncGeneratorStep (node_modules/@babel/runtime/helpers/asyncToGenerator.js:3:17)
      at _next (node_modules/@babel/runtime/helpers/asyncToGenerator.js:17:9)


Test Suites: 1 failed, 166 passed, 167 total
Tests:       1 failed, 3318 passed, 3319 total
Snapshots:   0 total
Time:        749.262 s
Ran all test suites.
```

La corrección fue añadir `await esperar()` antes de comprobar el texto de carga. No se modificó el código de producción tras esa ejecución ni se cambió la aserción.

### Reejecución de la suite afectada

```text
> npx jest --maxWorkers=1 src/__tests__/inmuebleDetalle.test.tsx
Test Suites: 1 passed, 1 total
Tests:       52 passed, 52 total
Snapshots:   0 total
Time:        46.088 s
Ran all test suites matching src/__tests__/inmuebleDetalle.test.tsx.
```

Código 0.

### Segunda ejecución completa de Jest

```text
> npx jest --maxWorkers=1
Test Suites: 167 passed, 167 total
Tests:       3319 passed, 3319 total
Snapshots:   0 total
Time:        653.389 s
Ran all test suites.
```

Código 0. La ejecución final pasó todas las suites y pruebas.

### Expo Doctor (requerido por AGENTS.md)

```text
> npx expo-doctor
npm error code ENOTFOUND
npm error syscall getaddrinfo
npm error errno ENOTFOUND
npm error network request to https://registry.npmjs.org/expo-doctor failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org
npm error network This is a problem related to network connectivity.
npm error network In most cases you are behind a proxy or have bad network settings.
npm error network
npm error network If you are behind a proxy, please make sure that the
npm error network 'proxy' config is set properly.  See: 'npm help config'
npm error A complete log of this run can be found in: C:\Users\osiom\AppData\Local\Packages\openai.codex_2p2nqsd0c76g0\AC\#!sandbox.{***}\npm-cache\_logs\2026-12-23T01_31_54_659Z-debug-0.log
```

Código 1. No fue posible descargar o ejecutar Expo Doctor por el fallo de resolución DNS del registro de npm. Ninguna dependencia del proyecto fue modificada.

### Verificación de zona

```text
Carpeta : C:/Users/osiom/Downloads/Rentcheck2/rentcheck-mobile
Base    : f7219a8 (merge-base con main)
Zona    : app/(arrendador)/cobrar.tsx, src/inicio/cobrar.ts, src/componentes/v5/inicio/FilaMoroso.tsx, src/componentes/v5/inicio/__tests__/cobrar.test.tsx, app/(arrendador)/ingresos.tsx, src/__tests__/ingresosArrendador.test.tsx, src/componentes/v5/inicio/PorInmueble.tsx, src/inicio/__tests__/ingresos.test.ts, src/inicio/ingresos.ts, app/(arrendador)/inmueble/[id]/index.tsx, app/(arrendador)/inmueble/[id]/unidad/[unidadId].tsx, src/__tests__/inmuebleDetalle.test.tsx, src/__tests__/unidadesPantallas.test.tsx, src/componentes/v5/inmuebles/EdificioV5.tsx, src/__tests__/portalAcciones.test.tsx, src/__tests__/portalInquilino.test.tsx, src/api/inquilino.ts, src/componentes/v5/inquilino/InicioContrato.tsx, src/componentes/v5/inquilino/__tests__/inicio.test.tsx, src/mantenimiento/__tests__/mantenimiento.test.ts, src/api/__tests__/inmuebles.test.ts, src/api/inmuebles.ts, src/consultas/inmuebles.ts, docs/reportes/APP-V5-DATOS.md
Dueño   : sí (los compartidos no se vigilan)

Estado Archivo                                                Motivo
------ -------                                                ------
OK     app/(arrendador)/cobrar.tsx
OK     app/(arrendador)/ingresos.tsx
OK     app/(arrendador)/inmueble/[id]/index.tsx
OK     app/(arrendador)/inmueble/[id]/unidad/[unidadId].tsx
OK     docs/reportes/APP-V5-DATOS.md
OK     src/__tests__/ingresosArrendador.test.tsx
OK     src/__tests__/inmuebleDetalle.test.tsx
OK     src/__tests__/portalAcciones.test.tsx
OK     src/__tests__/portalInquilino.test.tsx
OK     src/__tests__/unidadesPantallas.test.tsx
OK     src/api/__tests__/inmuebles.test.ts
OK     src/api/inmuebles.ts
OK     src/api/inquilino.ts
OK     src/componentes/v5/inicio/__tests__/cobrar.test.tsx
OK     src/componentes/v5/inicio/FilaMoroso.tsx
OK     src/componentes/v5/inicio/PorInmueble.tsx
OK     src/componentes/v5/inmuebles/EdificioV5.tsx
OK     src/componentes/v5/inquilino/__tests__/inicio.test.tsx
OK     src/componentes/v5/inquilino/InicioContrato.tsx
OK     src/consultas/inmuebles.ts
OK     src/inicio/__tests__/ingresos.test.ts
OK     src/inicio/cobrar.ts
OK     src/inicio/ingresos.ts
OK     src/mantenimiento/__tests__/mantenimiento.test.ts



RESULTADO: OK (24 archivo(s) dentro de la zona).
```

La verificación se ejecutó antes de los commits de funcionalidad y antes del reporte, con las rutas explícitas del encargo, sus piezas y pruebas directas, y `-Dueno`. La salida corresponde a la revisión que incluye el reporte.


### Git (cinco commits de funcionalidad, antes de crear el reporte)

```text
> git status --short
(sin salida, árbol limpio)

> git log --oneline main..HEAD
cc9bcd6 feat(inmuebles): quitar foto de portada
a9c1987 feat(inquilino): foto de la unidad desde el contrato
960d09a feat(inmuebles): mostrar desde cuándo está libre
8d2bc94 feat(ingresos): por inmueble según el rango
33ec757 feat(cobrar): datos del panel sin consultas por fila

> git diff --stat main...HEAD
 app/(arrendador)/cobrar.tsx                        | 45 +++----------
 app/(arrendador)/ingresos.tsx                      |  3 +-
 app/(arrendador)/inmueble/[id]/index.tsx           | 78 ++++++++++++++++++++--
 .../inmueble/[id]/unidad/[unidadId].tsx            | 12 ++++
 src/__tests__/ingresosArrendador.test.tsx          | 21 ++++--
 src/__tests__/inmuebleDetalle.test.tsx             | 73 +++++++++++++++++++-
 src/__tests__/portalAcciones.test.tsx              |  2 +-
 src/__tests__/portalInquilino.test.tsx             |  2 +-
 src/__tests__/unidadesPantallas.test.tsx           | 22 +++++-
 src/api/__tests__/inmuebles.test.ts                | 11 +++
 src/api/inmuebles.ts                               |  4 ++
 src/api/inquilino.ts                               |  4 +-
 src/componentes/v5/inicio/FilaMoroso.tsx           | 34 ++++------
 src/componentes/v5/inicio/PorInmueble.tsx          | 18 +++--
 .../v5/inicio/__tests__/cobrar.test.tsx            | 76 ++++++++-------------
 src/componentes/v5/inmuebles/EdificioV5.tsx        |  8 +++
 src/componentes/v5/inquilino/InicioContrato.tsx    | 13 +++-
 .../v5/inquilino/__tests__/inicio.test.tsx         | 37 +++++++++-
 src/consultas/inmuebles.ts                         | 22 ++++++
 src/inicio/__tests__/ingresos.test.ts              | 37 +++++++++-
 src/inicio/cobrar.ts                               |  6 +-
 src/inicio/ingresos.ts                             | 24 ++++++-
 src/mantenimiento/__tests__/mantenimiento.test.ts  |  2 +-
 23 files changed, 416 insertions(+), 138 deletions(-)
```
