# RV6 — Progreso

Rama `feat/rv6-rediseno`, desde `main` = b445cec. Paquete: `..\_diseno\v6` (guía copiada en `docs/diseno/v6/`).

## F0 · Preparación — hecha
- Rama creada; `feat/ps-a2-precio` borrada (vacía).
- 58 dibujos en `assets/v6/` (732 KB), sin las fotos `f_*`.
- `VIBRATE` sale de `blockedPermissions`.
- OpenAPI del servidor: 96 rutas, **sí trae `/unidades/{id}/precio-sugerido`**, `emergencia` y la huella en la lista de recibos.
- Inventario en `RV6-inventario.md`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/portalAcciones.test.tsx`, `src/__tests__/portalInquilino.test.tsx`, `src/mantenimiento/__tests__/mantenimiento.test.ts` | La unidad de prueba lleva `nombre` y `tipo` | El servidor ahora los entrega en el contrato del inquilino y los tipos los exigen |

## F1 · Sistema — hecha
- `src/tema.ts`: `v6`, `tipografiaV6` y `TemaV6` son el sistema. `colores`, `v2` y `v5` quedan como **alias** a la paleta v6 para lo que falta migrar; se borran en F8.
- Figtree (5 pesos) es la única letra que se carga. Los paquetes de Manrope, Bricolage y Plex Mono se desinstalan en F8.
- `src/componentes/v6/`: Boton, Acciones (Pildora, Enlace, BotonDoble), Opciones (BarraOpciones, OpcionConCirculo, Interruptor, Casilla), Listas (Fila, PendientePrincipal, Cuadricula, Celda, Pasos, AvisoV6, Dato, Etiqueta), Cabeceras (Titulo, Cifra, Momento, Lugar), Lugar, Escena (VentanaMes, LeyendaVentanas, Edificio), Pantalla y Grupo, BarraInferior, Dibujo, Icono, Textos.
- Las piezas base viejas toman la v6 por dentro: `v5/Boton`, `Segmento`, `BotonTexto` y `BotonAtras` delegan en v6; `Boton`, `PantallaV5`, `HojaInferior`, `EsqueletoV2`, `EstadoVacio`, `CampoTexto`, `Controles` y `FilaNavegacion` cambiaron de estilo.
- Los dos layouts de pestañas usan `v6/BarraInferior`. Arrendador: Inicio, Inmuebles, **Pagos, Contratos**, Cuenta.
- Galería en `/galeria-v6` (solo `__DEV__`), en lugar de la v5. Se borraron `BarraInferiorTexto` y `v5/pestanas` (sin usos).
- Plata: `centavosAPesosTexto` escribe `$1.250.000`, sin espacio.

### Decisiones
- Los dibujos grises de la barra son archivos propios (`assets/v6/barra/`): los filtros de imagen no funcionan en todos los Android.
- `v5/Boton` va compacto si su estilo trae `flex` (dos en una fila).
- En «no encontrado» ya no hay un segundo botón «Volver»: el de la cabecera ahora está escrito y hace lo mismo.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| 39 archivos de prueba con montos | `$ N` → `$N` | El dinero va sin espacio (LEEME §2) |
| `src/cobro/__tests__/whatsapp.test.ts` | `%24%201.000` → `%241.000` | Lo mismo, en el enlace codificado |
| `src/__tests__/pantallas.test.tsx` | La única letra permitida es Figtree | Cambio de letra |
| `v5/__tests__/textosYFilas`, `controles`, `estadosDeBorde`; `v2/__tests__/ventanaV5`; `__tests__/CampoFormulario` | Colores y medidas de la v6 (botón 64, campo 58, etiqueta 17, ceja 15); el vacío ya no lleva ventana punteada | Solo aspecto; se conserva lo que mide comportamiento |
| `v5/__tests__/barraInferior` → `v6/__tests__/barraInferior`; bloque de la barra de `componentesV2` | Se muda con la pieza; raya en lugar de píldora ámbar; orden nuevo | La barra es de la v6 |
| `navegacionArrendador`, `panelArrendador` | Orden de las pestañas | Pagos va antes que Contratos |
| `v5/__tests__/galeriaV5` → `v6/__tests__/galeriaV6`; `apkDemo`, `accesoRediseno` | Galería v6; se quitó la comprobación del color ámbar de «Ver mi contrato» | Galería nueva; el botón principal es de tinta |

## F2 · Arrendador día a día — hecha
Pantallas 9–11, 13–22 y 40.

| Pantalla | Archivo | Qué quedó |
|---|---|---|
| Inicio (9, 10) | `(pestanas)/panel` | Lo recibido del mes con su barra, «Hoy te toca» (lo primero lleva el único botón principal), asistente. Sin unidades: «Tres pasos y listo» |
| Avisos (11, 13) | `v5/alertas/PantallaAlertas` | Piezas v6, para los dos roles |
| Pagos (14) | `(pestanas)/pagos-arrendador` | Sin pestañas internas: cuánto le deben, «Te toca revisar», «Mes a mes» y «Más» |
| Pagos de una persona (40) | `contrato/[id]/estado-cuenta` | Edificio con una ventana por mes; tocar un mes dice cómo va |
| Cobrar | `cobrar?contratoId=` | De a una persona, con «Seguir con…». Sin contrato lleva a Pagos |
| Revisar (15–19) | `pago/[id]` | Comprobante, si el valor es el correcto, hoja de aprobar, respuesta con motivo y resultado |
| No aprobados (20) | `pagos-no-aprobados` (nueva) | Antes era una pestaña de Pagos |
| Recibo (21) | `pago/[id]/recibo` (nueva) | Papel, enviar o descargar, comprobar, copiar huella |
| Ingresos (22) | `ingresos` | Gráfica con año anterior y promedio, arrastre, filtro por inmueble, lista |

### Decisiones y diferencias con la maqueta
- «Hola, Marta»: no se supone el género de nadie.
- En Inicio ya no están «Tus inmuebles» (tiene su pestaña) ni el acceso a Ingresos (pasa a Pagos, «Lo que has recibido»).
- La foto de cada fila es la del lugar, no la miniatura del comprobante.
- Avisos: «Ayer» va dentro de «Esta semana». Se conserva el filtro Sin leer / Todos.
- Pagos pide hasta 12 estados de cuenta; quien debe siempre se ve. Con más de 8 al día, quedan detrás de un enlace.
- «Pagos que no aprobaste» va sin contador: contarlos obligaría a pedir la lista en cada visita a Pagos.
- Pagos de una persona: el servidor solo da los meses hasta hoy, así que los futuros no se dibujan. Con más de 12, «Ver meses anteriores». Sin «Descargar todos los comprobantes»: no hay esa descarga por contrato.
- El rechazo sigue en una hoja (en la maqueta es una pantalla): así no se pierde lo escrito ni la recuperación tras «sin respuesta».
- `VisorImagen`: «Cerrar» pasa arriba en toda la app, y desde el comprobante se puede descargar.
- Ingresos:
  - En la comparación del año dice «a esta fecha en 2025», porque el servidor compara el mismo tramo y no el año completo.
  - El promedio es solo de los meses cerrados (la maqueta incluye el que va en curso, que lo baja). Con menos de dos, no sale.
  - 3 y 6 meses no se comparan: el servidor no da ese total del año anterior. Debajo de la cifra va el rango («jul – dic 2026»).
  - Si el rango cruza de año, «Por inmueble» es del año y lo dice. Tocar un inmueble pasa a «Este año».
  - Al tocar el mes en curso se conservan por revisar, falta y esperado (A-42).

### Borrado
`v5/inicio/`: BarraRecaudo, CabeceraInicio, FilaMesIngreso, FilaMoroso, FotoLugar, PorHacer, PorInmueble, TusInmuebles. `v5/pagos/`: ComprobanteMesa, DetallesCuaderno, HojasPago, ListasPagos, ReciboEnPapel, RevisarComprobante. En `src/panel/ingresos.ts`: `barrasDeIngresos`, `etiquetaMesGrafica`, `tituloDelMes`; en `src/inicio/ingresos.ts`: `textoComparacion`.

Quedaron sin uso, para F8: `v5/MesaCaptura`; en `src/pagos/presentacion.ts` `fotoDeUnidad`, `inicialDeMes`, `ventanaDelMes`; en `src/panel/presentacion.ts` `inicialDeMes`, `escalarBarras`, `textoVariacion`; en `src/inicio/cobrar.ts` `textoContratosVencidos`. `v2/GraficaBarrasPeriodo` lo usa todavía la respuesta del asistente (F7).

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/panelArrendador.test.tsx` | Saludo, píldora «Avisos», recaudo y «Hoy te toca» con los textos nuevos. Salen los bloques de la foto de cabecera, «Tus inmuebles» y el enlace «Ingresos del año». Entran los tres pasos, un solo botón principal y cobrar a uno solo | Pantallas 9 y 10. El acceso a Ingresos se prueba ahora en `pagosArrendador` |
| `src/__tests__/pagosArrendador.test.tsx` | Sin segmentos; «Rechazados» se prueba en `/pagos-no-aprobados`; el sello pasa a ser el título del resultado; textos nuevos de botones, hojas y avisos. Se conservan PATCH único, doble toque, 409, sin respuesta, URL fresca y motivos | Pantallas 14 a 20 |
| `src/__tests__/reciboArrendador.test.tsx` | Mismas comprobaciones, ahora sobre `/pago/[id]/recibo`; «mientras llega» y «si falla» vienen de `pagosArrendador` | El recibo tiene pantalla propia |
| `src/__tests__/cuadernoArrendador.test.tsx` | Filas que se expanden → ventanas; el recibo se abre en su pantalla. La huella y el recibo sin emitir se prueban en `reciboArrendador` | Pantalla 40 |
| `src/__tests__/accionesContratoRediseno.test.tsx`, `accionesContrato.test.tsx` | El bloque del estado de cuenta lee ventanas en vez de renglones, y los textos nuevos | Pantalla 40 |
| `src/__tests__/ingresosArrendador.test.tsx`, `src/inicio/__tests__/ingresos.test.ts` | Abre en «Este año» (en enero, 6 meses); el detalle del mes pasa a la cifra grande; comparación en palabras. Entran enero, sin año anterior, filtro por inmueble y arrastre | Pantalla 22 |
| `src/panel/__tests__/ingresos.test.ts` | Salen los casos de las tres funciones borradas | Eran de la gráfica anterior |
| `v5/inicio/__tests__/cobrar.test.tsx` → `src/__tests__/cobrarArrendador.test.tsx` | Se muda y prueba el cobro de a una persona. Horario, una vez al día y «volver de WhatsApp» se conservan | Pantalla de cobrar |
| `src/__tests__/alertas.test.tsx`, `src/alertas/__tests__/*` | Grupos y textos nuevos | Pantallas 11 y 13 |
| `src/inicio/__tests__/cola.test.ts` | Textos y destinos nuevos | «Hoy te toca» |
| `src/__tests__/asistentePuntaAPunta.test.tsx` | «Ver todos en Pagos»; «una vez al día» se comprueba persona por persona | Cobrar es de a una |
| `src/__tests__/navegacionArrendador.test.tsx` | «Hola, Camila» y «Ya revisaste todo» | Textos nuevos |
| `src/__tests__/pantallas.test.tsx` | Textos de carga de Inicio y Pagos; entran no aprobados, recibo e Ingresos | Textos nuevos y pantallas nuevas |
| `src/pagos/__tests__/pagos.test.ts` | «Otro» → «Otro motivo» | Texto de la maqueta |

Nuevas: `v6/pagos/__tests__/pisos.test.ts` y casos en `presentacion`, `cobrar` y `horario`.

### El error de Cobrar
- **Qué pasaba:** con `/cobrar` abierta, si llegaba otro contrato (por ejemplo, desde el asistente), la pantalla seguía con la persona anterior: su nombre, su mensaje y su número de WhatsApp.
- **Causa:** `Recorrer` guarda la persona inicial en su estado al montarse. Al cambiar solo el parámetro de la ruta, React reutilizaba el componente y ese estado no cambiaba.
- **Arreglo:** `key={contratoId}` en `app/(arrendador)/cobrar.tsx`: otro contrato monta la pantalla de nuevo.
- **Prueba:** `src/__tests__/cobrarArrendador.test.tsx`, «si el enlace cambia de contrato con la pantalla abierta, cambia de persona y de mensaje». Comprueba persona, mensaje y número, y que a la primera no se le registra recordatorio. Sin el `key` falla. También lo recorre `asistentePuntaAPunta.test.tsx`.

### Verificación
`tsc` y `lint` limpios. Suite completa repetida el 23 de diciembre de 2026, una mitad después de la otra:

```
npx jest --maxWorkers=2 --shard=1/2
Test Suites: 87 passed, 87 total
Tests:       1413 passed, 1413 total
Snapshots:   0 total
Time:        84.89 s
Ran all test suites.

npx jest --maxWorkers=2 --shard=2/2
Test Suites: 87 passed, 87 total
Tests:       2039 passed, 2039 total
Snapshots:   0 total
Time:        144.05 s
Ran all test suites.
```

Jesús la revisó en el teléfono, sin correcciones.

## Siguiente paso
F3: pantallas 23–36 y «Sugerir precio» (LEEME §8).
