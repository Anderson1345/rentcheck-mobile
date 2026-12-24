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

## F3 · Inmuebles, arreglos y cuenta — hecha
Pantallas 23–36.

| Pantalla | Archivo | Qué quedó |
|---|---|---|
| Inmuebles (23) | `(pestanas)/inmuebles` | Una tarjeta por inmueble con su foto o su dibujo y su estado en palabras. Con una sola unidad abre la unidad |
| Un inmueble (24) | `inmueble/[id]` | Cuadrícula de unidades con quién las tiene y cómo van; Arreglos y Nuevo contrato |
| Unidad con contrato (25) | `unidad/[unidadId]` → `UnidadOcupada` | Debe, por revisar o al día, con un solo botón; llamar y escribir; pagos, contrato, arreglos, fotos de la entrega |
| Unidad libre (26) | → `UnidadLibre`, `UnidadPorEmpezar` | Precio, cómo es, quién la tuvo antes, Arrendar o Seguir con el contrato |
| Sugerir precio (27) | `unidad/[unidadId]/precio` (nueva) | Datos opcionales → cifra, gráfica, por qué, tope legal, «Usar $X» |
| Formularios (28–31) | `inmueble/nuevo`, `editar`; `unidad/nueva`, `editar` | Los mismos campos. La portada, quitarla y eliminar pasan a Editar |
| Arreglos (32–34) | `mantenimiento`, `[id]`, `terminados` (nueva) | «Primero este», sin empezar, en arreglo; terminados aparte |
| Cuenta (35) y perfil (36) | `(pestanas)/mas-arrendador`, `perfil` | Llave Bre-B, perfil y salir |

### Decisiones y diferencias con la maqueta
- Filtros de Inmuebles solo desde 4 inmuebles. Las ventanas de colores pasan a etiquetas con palabras; lo que está al día no lleva.
- Habitaciones y baños siguen siendo un número exacto (la maqueta usa fichas con «5+», que perdería el valor).
- La maqueta pregunta qué tipo de inmueble es; el servidor no tiene ese dato. Se conserva el uso: Vivienda o Comercio.
- Los errores de los formularios siguen diciendo «canon base», como pide el encargo. **Duda:** el campo ahora se llama «Arriendo que pides».
- «Quién la tuvo antes», no «quién vivió»: también hay locales y parqueaderos.
- Si la persona debe, «Escribir» lleva a Cobrar (horario y una vez al día). Si no, abre WhatsApp sin mensaje.
- Sugerir precio: las cifras completas van en la leyenda, no sobre la gráfica, para que no se monten. Un tope muy lejano se dice en palabras y no se dibuja. El servidor no da los arriendos propios uno por uno: solo se dibujan los que la persona escribió.
- Arreglos: el servidor no manda título ni categoría. El título es lo primero que contaron y el dibujo sale de palabras clave. Tampoco manda cuándo se terminó: se dice cuándo se reportó.
- «Lo verá terminado», sin prometer un aviso al inquilino.
- Cuenta ya no repite Arreglos, Ingresos, Avisos ni Asistente: están en Inicio, Pagos y cada inmueble. Correo y celular siguen en Mi perfil.

### Errores que salieron con las pruebas (corregidos)
- Al eliminar un inmueble desde Editar, la portada lo volvía a pedir y respondía 404. Lo cubre `inmuebleDetalle` («NO vuelve a pedir el detalle»).
- Al salir de Sugerir precio mientras calculaba, `gcTime: 0` dejaba un temporizador repitiéndose sin descanso hasta la respuesta. Lo cubre `precioSugerido` («salir mientras calcula…»).

### Borrado
`v5/inmuebles/` (EdificioV5, FichaInmuebleV5, DetalleUnidadV5), `v5/formulario/FormularioV5`, `v5/arreglos/ColaSolicitudes` y `DetalleSolicitudArrendador`. En `mantenimiento/reglas`: `SEGMENTOS_ARRENDADOR`, `contarPorEstado`, `listaDeSegmento`. En `inmuebles/presentacion`: `descripcionDeFachada`, `etiquetaCortaDeUnidad`, `estadoInmuebleV5`, `ventanaOcupacionV5`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/inmueblesLista` | Etiquetas con palabras en lugar de ventanas; los filtros se prueban con 4 inmuebles. Entran por revisar, foto y una sola unidad | Pantalla 23 |
| `src/__tests__/inmuebleDetalle` | Celdas en lugar de la fachada y la ficha. Cambiar y quitar la portada y eliminar se prueban en Editar, con las mismas comprobaciones | Pantalla 24 |
| `src/__tests__/unidadesPantallas` | Nombres nuevos de campos y botones; mascotas es Sí o No. Entran libre, por empezar, con deuda, por revisar, al día y cuenta con error | Pantallas 25, 26, 30, 31 |
| `src/__tests__/inmuebleCrear` | «Guardar inmueble», Vivienda y Comercio, encabezados | Pantalla 28 |
| `src/__tests__/perfilArrendador` | «Celular», «Tu llave Bre-B (opcional)», «Poner foto», el correo al final | Pantalla 36 |
| `v5/cuenta/__tests__/cuenta` | Salen las puertas a Arreglos, Ingresos y Asistente; entran que no se repiten y el error del perfil | Pantalla 35. Se prueban en `panelArrendador` y `pagosArrendador` |
| `src/__tests__/mantenimientoArrendador`, `src/mantenimiento/__tests__/mantenimientoArrendador` | Grupos en lugar de segmentos; filtros en una hoja; textos. Se conservan una sola petición, orden, filtros en el servidor, doble toque, 409, sin respuesta, URL fresca y 404. Entran terminados y el filtro que llega de la unidad | Pantallas 32–34 |
| `src/__tests__/mantenimientoInquilino` | «Ver grande» en lugar de «Ampliar» | Comparte el adjunto |
| `src/__tests__/navegacionArrendador`, `portalAcciones`, `portalInquilino`, `pagosInquilino`, `v5/__tests__/objetos` | Textos: «Poner foto», «Copiar la llave», «Llave copiada» | Piezas compartidas |
| `src/componentes/__tests__/CampoFormulario` | El dinero mide 19 en lugar de 20 | Letra v6 |
| `src/inmuebles/__tests__/presentacion`, `presentacionV5` | Salen los casos de las funciones borradas; entran las señales | Etiquetas con palabras |

Nuevas: `precioSugerido`, `precio/precio`, `mantenimiento/presentacion`, `v6/contacto`.

### Verificación
`tsc` y `lint` limpios. Pruebas de lo tocado, en verde: 82 suites de `src/` (1324 pruebas) y las de pantallas de inmuebles, unidades, precio, arreglos, cuenta, contratos, portal, asistente e Inicio. La suite completa toca al cerrar F5. No se ha visto en un teléfono.

## F4 · Contratos — hecha
Pantallas 37–53.

| Pantalla | Archivo | Qué quedó |
|---|---|---|
| Contratos (37) | `(pestanas)/contratos-arrendador` | Activos, por empezar y terminados, sin pestañas; «Tienes uno a medias»; buscador. `?filtro=` sigue sirviendo y ofrece «Ver todos los contratos» |
| Un contrato (38) y terminado (43) | `contrato/[id]` | Cuánto paga y hasta qué día, el avance del plazo, llamar y escribir, y las filas a pagos, contrato, código, fotos, paz y salvo y cambios |
| El contrato (39) | `contrato/[id]/documentos` | Todos los datos en papel, el PDF, los otrosíes y generar lo que falte |
| Código para entrar (40) | `contrato/[id]/acceso` | Código, QR, enviar, copiar y crear uno nuevo |
| Fotos (41) | `contrato/[id]/inventario` | Al entregar y al devolver, por lugares |
| Paz y salvo (42) | `contrato/[id]/paz-y-salvo` (nueva) | Con deuda lleva a lo que debe; si no, se crea |
| Cambiar o terminar (44) | hoja en `contrato/[id]` | Seguir con cambios y Terminar |
| Subir, alargar, no renovar, terminar, aceptar (45–50) | `incremento`, `prorroga`, `aviso`, `terminacion` | Qué va a pasar, en pasos, antes de decidir |
| Corregir (51, 52) y resultados (53) | `corregir`, `corregir-inquilino`, `v6/contratos/ResultadoAccion` | Los mismos campos y reglas |

### Decisiones y diferencias con la maqueta
- «Cambiar o terminar» es una hoja y no una pantalla nueva: así no hay una ruta más que mantener y se conserva la confirmación de cancelar un contrato por empezar.
- La casilla «Entiendo lo que esto significa» se conserva también en subir y alargar, aunque la maqueta solo la pone en los pasos legales: ya existía.
- El PDF tiene un solo botón, «Ver o enviar el PDF»: el teléfono lo abre desde el mismo menú con el que se comparte.
- El recordatorio de cobro sale del contrato: «Escribir» lleva a Cobrar si la persona debe (horario, una vez al día y número válido se aplican allá).
- Se agrega la fila «Pagos y recibos», que la maqueta no trae y era una función.
- El paz y salvo creado se avisa en la misma pantalla, con su fila para enviarlo.
- Partes, garantías, reglas, cómo se paga y subidas salen del detalle: ahora se leen en el contrato en papel.
- `terminacion` y `aviso` del inquilino comparten estas piezas y ya tienen el aspecto v6; su versión de solo lectura toca en F6.

### Error que salió al revisar (corregido)
- El asistente llevaba «Ver paz y salvo» a los documentos del contrato, donde ya no está. Ahora abre su pantalla. Lo cubre `asistente/acciones`.

### Borrado
`v5/contratos/` completo (`MesaDecision`, `textos`; lo demás se mudó a `v6/contratos/`), `v5/nuevo-contrato/TarjetaCodigo`, `FilaPeriodo`. En `contratos/lectura`: `FILTROS`, `conteosFiltros`, `filtroInicial`, `proximosPagos`. En `contratos/acciones`: `textoResumenSolicitud`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/contratosLectura` | Grupos en lugar de pestañas. Los datos del contrato se comprueban en papel. Del recordatorio queda a dónde lleva «Escribir»; mensaje, horario, una vez al día y número válido siguen en `cobrarArrendador` y `recordatorioCobro` | Pantallas 37–40, 43 |
| `src/__tests__/accionesContrato`, `accionesContratoRediseno`, `vistasPrevias` | Títulos nuevos; el resumen se lee de los pasos y la cabecera. Se conservan cuerpos enviados, casilla, tope legal, carrera de vistas previas, doble toque, 409, 403, 404 y sin respuesta | Pantallas 44–47 |
| `src/__tests__/terminacionCorreccion` | «Revisar la solicitud», «Cancelar mi solicitud», «Aceptar» y campos nuevos. El motivo se comprueba en su campo | Pantallas 48–52 |
| `src/__tests__/pazYSalvoArrendador` | Se muda a su pantalla; entran con deuda, por revisar y cuenta que no carga | Pantalla 42 |
| `src/__tests__/inventarioContrato` | Títulos; las fotos se cuentan por su dirección, porque los lugares ahora son dibujos | Pantalla 41 |
| `src/__tests__/portalAcciones`, `miContratoRecibos`, `recibosInquilino` | Textos | Piezas compartidas con el inquilino |
| `src/__tests__/asistenteContrato`, `navegacionArrendador` | Un texto cada una | Código para entrar y botón de Contratos |
| `src/asistente/__tests__/acciones` | Destino del paz y salvo | Pantalla nueva |
| `v6/contratos/__tests__/*` (antes en `v5`) | Textos, «resultado» en lugar de «sello», depósito en el papel. Los 240 casos de opciones no cambian | Se mudaron con sus piezas |
| `src/contratos/__tests__/lectura`, `src/inquilino/__tests__/portal` | Salen los casos de las funciones borradas | Ya no se usan |

Nuevas: `contratos/presentacion`, `v6/contratos/piezasContrato`.

### Verificación
`tsc` y `lint` limpios. En verde, por archivos: las pruebas de `src/contratos`, `src/inquilino`, `src/asistente` y `src/componentes/v6`, y las de pantallas de contratos, paz y salvo, fotos, portal, asistente y navegación. La suite completa toca al cerrar F5. No se ha visto en un teléfono.

## F5 · Nuevo contrato — hecha
Pantallas 54–67. De seis pasos a ocho: Qué, Quién, Cuánto, Fechas, Cómo paga, Respaldo, Reglas y Leer y crear.

| Pantalla | Archivo | Qué quedó |
|---|---|---|
| Los ocho pasos (54–61) | `contrato/nuevo`, `v6/nuevo-contrato/Paso*`, `Folio` | Arriba, el contrato en papel que se escribe con cada respuesta; abajo, una pregunta por pantalla |
| Leer y crear (61) | `HojaContrato`, `clausulas`, `AlCrearlo` | El contrato entero, con «Cambiar» en cada cláusula y lo que pasa al crearlo |
| Hojas (62–64, 66, 67) | `Hojas`, `PasoQuien`, `PasoPaga` | Salir, tope legal, seguir uno a medias, escoger a alguien conocido y otra cuenta |
| Listo (65) | `contrato/[id]/creado` | Enviar el código primero; después, las fotos de entrega |

El cuerpo de `POST /contratos` no cambia. Respaldo y Reglas se escriben en los dos textos de siempre (`contratos/acuerdos`): `datos_fiador_o_poliza` y `condicionesParticularesTexto`. Un texto propio o del asistente que no se pueda repartir en campos sale completo y no se le cambia ni una letra.

### Borradores
Se guardan con versión 2 y la misma clave. Los de seis pasos se abren sin perder datos: del 1 al 5 en el mismo paso y «Revisar» en el octavo. Lo cubren `contratos/borrador`, `contratoOchoPasos` y, con los del chat, `asistentePuntaAPunta`.

### Decisiones y diferencias con la maqueta
- Los servicios en vivienda se ofrecen al revés, «Tú pagas los servicios»: la plantilla ya dice que los paga quien arrienda.
- Subarrendar no es un interruptor sino un aviso: las tres plantillas ya lo prohíben sin permiso escrito.
- El depósito va en Cuánto y no en Cómo paga, junto a la otra cifra.
- En un local, Reglas pide a qué se dedica: la plantilla remite la actividad a ese texto.
- Se conservan 36 meses, «Otra fecha» para el fin y cualquier día de pago con «Otro».
- Respaldo tiene «Escribirlo con mis palabras», para lo que no cabe en los campos.
- «Guardar y seguir después» está del paso 2 al 8. «Salir» solo está en el primero; en los demás va «Atrás».
- Seguir un borrador es una pantalla y no una hoja: todavía no hay nada detrás.
- El tope legal del paso 3 sale de `GET /unidades/{id}/tope-canon`. Si el servidor no lo sabe o falla, no se muestra.
- En el papel el dibujo desaparece desde que hay una cifra.

### Borrado
`v5/nuevo-contrato/` (se mudó a `v6/nuevo-contrato/`; `PasoRevisarV5` lo reemplazan `HojaContrato` y `AlCrearlo`). En `contratos/esquemas`: `TOTAL_PASOS`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/asistenteContrato` | Ocho pasos; tocar la unidad ya sigue; «Atrás» arriba; textos nuevos; el resumen se lee en cláusulas; el depósito se prueba en el paso 3. Se conservan cuerpos enviados, tope con confirmación, primer cobro, doble toque, 409, sin respuesta y salida protegida | Pantallas 54–67 |
| `src/__tests__/asistentePuntaAPunta` | «Cédula», dos pasos más, y salir con «Guardar y seguir después» | Lo mismo |
| `src/__tests__/navegacionArrendador` | «Paso 1 de 8» | Lo mismo |
| `v6/nuevo-contrato/__tests__/pasos` (antes en `v5`) | Preguntas nuevas y ocho pasos; entran respaldo y depósito | Lo mismo |
| `src/contratos/__tests__/borrador` | Se guarda con versión 2; entran los de seis pasos | Borradores |
| `src/contratos/__tests__/borradorAsistente` | Una ruta de importación | Se mudó la carpeta |
| `src/__tests__/asistenteEntrada` | La entrada del arrendador se prueba en Inicio y no en Cuenta. Los casos «no aparece» comprueban además que la pantalla cargó | F3 quitó la fila «Asistente» de Cuenta (pantalla 35) y la prueba no se había mudado: fallaba desde entonces |

Nuevas: `contratoOchoPasos`, `contratos/acuerdos`.

### Verificación
`tsc` y `lint` limpios.
Suite completa, una mitad después de la otra. La primera pasada dio 1 fallo en la mitad 1 (`asistenteEntrada`, abajo) y la mitad 2 en verde. Se corrigió y se repitieron las dos:

```
> npx jest --maxWorkers=2 --shard=1/2
Test Suites: 91 passed, 91 total
Tests:       1679 passed, 1679 total
Snapshots:   0 total
Time:        75.493 s, estimated 83 s
Ran all test suites.

> npx jest --maxWorkers=2 --shard=2/2
Test Suites: 91 passed, 91 total
Tests:       1926 passed, 1926 total
Snapshots:   0 total
Time:        169.773 s
Ran all test suites.
```

No se ha visto en un teléfono.

## F6 · Inquilino — hecha
Pantallas 68–86 y 88–92.

| Pantalla | Archivo | Qué quedó |
|---|---|---|
| Inicio (68) | `(pestanas)/mi-panel`, `v6/inquilino/InicioContrato` | El mes que manda, con un caso por estado; el contrato y «Pregúntale al asistente» |
| Cómo pagar (69) | `como-pagar` (nueva) | Llave, datos de recaudo y referencia para copiar, en pasos, y «Ya pagué» |
| Enviar el comprobante (70–72) | `reportar-pago` | Mes y foto; datos leídos o a mano; enviado |
| Mis pagos (74) | `(pestanas)/pagos`, `MisPagosContrato` | Edificio con un mes por ventana y el detalle del mes |
| Enviados (75, 73) | `enviados`, `enviado/[id]` (nuevas) | Lo que se envió, con su motivo si no lo aprobaron |
| Recibo (76) | `mi-contrato/[id]/recibo` (nueva) | En papel, con descargar, comprobar y copiar huella |
| Contrato (77–83) | `mi-contrato/[id]` y `leer`, `fotos`, `paz-y-salvo`, `irme` (nuevas); `aviso`, `terminacion` | Cada cosa en su pantalla |
| Arreglos (84–86) | `(pestanas)/solicitudes`, `nueva-solicitud`, `solicitud/[id]` | Abiertos y terminados; pedir; en qué va |
| Cuenta y contratos (88–92) | `(pestanas)/mas`, `mi-perfil`, `mis-contratos`, `agregar-contrato` | Perfil, contratos, comprobantes con IA y salir |

Enlaces viejos: `mi-contrato/[id]/estado-cuenta` y `/recibos` llevan a Mis pagos de ese contrato; `/recibos?pagoId=`, al recibo. Si el contrato no es de la persona, dicen «No encontramos este contrato».

### Decisiones y diferencias con la maqueta
- Tres formas a la vista para el comprobante (tomar foto, elegir foto, subir PDF); la maqueta muestra dos.
- Las fotos de entrega se ven directamente por lugar, sin una pantalla de lugares antes.
- El tipo de daño solo cambia el ejemplo del campo y, en Gas, muestra el aviso de emergencia. No se envía: el servidor no lo recibe.
- Los pasos de un arreglo no llevan más fecha que la del pedido, porque el servidor no da las otras. Tampoco sale el nombre del arrendador.
- La fila de un arreglo dice además si se pidió urgente y si lleva video.
- El aviso de emergencia conserva su texto exacto.
- «Reportar pago» sale del contrato: está en Inicio y en Mis pagos.
- «Lo están revisando» va sin dibujo cuando hay cifra.
- La puntualidad sale del Inicio, como en la v5.
- El recibo conserva «Comprobar que es auténtico» y «Copiar huella», que la maqueta no trae.

### Borrado
`v5/inquilino/`, `v5/pagos/`, `v5/arreglos/{DetalleSolicitud,FilaArreglo,ListaSolicitudes}`, `v5/cuenta/Identidad`, `contratos/FilaAccionContrato`, `pagos/{ReferenciaPago,LlaveArrendador,ComprobantePago}`. En `recibos/Recibos`, la hoja del recibo; en `contratos/LecturaContrato`, la sección de documentos; en `inquilino/misPagos`, `aprobadoDelAnio`, `proximaFechaLimite` y `puntualidadEnCifra`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `v6/inquilino/__tests__/{inicio,misPagos,reportar}` (antes en `v5`) | Textos; la llave y los datos se prueban en Cómo pagar, y recibo y enviado en su pantalla. Entran los pasos de Cómo pagar, sin referencia, sin llave ni datos, contrato ajeno, redirecciones y cambio de mes | Pantallas 68–76 |
| `v5/pagos/__tests__/CuadernoPagos` | Sale con su pieza | Reemplazada por el edificio, que tiene su prueba |
| `src/__tests__/miPanelInquilino` | Textos; «Pagar» abre Cómo pagar; llave, datos y referencia se prueban allá. Sale el cuaderno: los meses se prueban en `misPagos` | Pantallas 68, 69 y 74 |
| `src/__tests__/pagosInquilino`, `revisionComprobanteIa` | Textos y botones. Se conservan montos, período, clave de idempotencia, doble toque, lectura con IA y errores | Pantallas 70–75 |
| `src/__tests__/recibosInquilino`, `miContratoRecibos`, `reciboHistorialInquilino`, `asistenteRecibo` | La lista de recibos es ahora Mis pagos; el recibo y el paz y salvo se prueban en sus pantallas. Se conservan URL fresca, sin URL, 404, caché sin URL y recibo recién creado. Entran «Parte del arriendo» y el pago sin recibo | Pantallas 74–76 y 81 |
| `src/__tests__/portalInquilino`, `portalAcciones` | Textos y pantallas nuevas del contrato. Una espera fija pasó a esperar la respuesta | Pantallas 77–83 y 88–92 |
| `src/__tests__/mantenimientoInquilino` | Grupos en lugar de segmentos; textos; «Urgente» y el video se leen en la fila. Se conservan clave, doble toque, 409, 422, video, progreso, cancelar y URL fresca | Pantallas 84–86 |
| `src/__tests__/asistenteEntrada` | La entrada del inquilino se prueba en Inicio | Pantalla 68 |
| `src/__tests__/{alertas,pantallas,vinculacionFlujo,asistentePuntaAPunta}`, `v5/__tests__/estadosDeBorde` | Textos; la campana es la píldora «Avisos»; la emergencia es un solo texto y se busca por él | Piezas v6 |
| `src/asistente/__tests__/acciones` | El paz y salvo del inquilino abre su pantalla | Pantalla nueva |
| `src/inquilino/__tests__/{misPagos,mesQueManda}`, `src/pagos/__tests__/pagos` | Textos; salen los casos de las funciones borradas; entra el titular de Mis pagos | Ya no se usan |
| `src/pagos/__tests__/historial` | Entra «primer», «segundo» envío | Pantalla 75 |

### Verificación
`tsc` y `lint` limpios. En verde, por archivos, todas las pruebas de pantallas del inquilino, asistente, avisos, vinculación, `src/pagos`, `src/inquilino`, `src/mantenimiento` y `src/componentes`. La suite completa toca al cerrar F8. No se ha visto en un teléfono.

## F7 · Entrada y asistente — hecha
Pantallas 1–8, 12 y 87.

| Pantalla | Archivo | Qué quedó |
|---|---|---|
| Bienvenida (1) | `(auth)/index`, `v6/acceso/Bienvenida` | Una escena quieta y tres entradas: «Tengo inmuebles», «Soy inquilino», «Ya tengo cuenta» |
| Entrar (2) | `login-arrendador`, `login-inquilino`, `v6/acceso/PantallaEntrar` | Una sola pantalla; el rol se elige arriba |
| Crear cuenta (3) | `registro-arrendador` | Formulario v6 |
| Recuperar y restablecer (4, 5) | `recuperar-contrasena`, `restablecer-contrasena` | Cabecera con dibujo y pie fijo |
| Verificar el correo (6) | `verifica-correo` | Seis casillas; se puede pegar y autorrellenar |
| Código del inquilino (7, 8) | `activar`, `activar/[codigo]`, `v6/acceso/PantallaCodigo` | Código, cuenta nueva o «Ya tengo una cuenta» |
| Asistente (12, 87) | `asistente-arrendador`, `asistente`, `v6/asistente/` | Cabecera fija, burbujas, borradores en su hoja, gráfica de Ingresos y compositor redondo |

**Emergencia:** manda el campo `emergencia` de la respuesta. Si el servidor no lo trae, se reconoce la frase «llama primero al 123». Un borrador de arreglo marcado como emergencia también muestra el aviso.

### Decisiones y diferencias con la maqueta
- «Tengo inmuebles» lleva a crear la cuenta. Registro y la pantalla del código agregan «Ya tengo cuenta».
- Restablecer conserva el campo Correo: la API lo pide y se puede llegar sin él.
- La cuenta del inquilino conserva «Repite la contraseña» y muestra solo unidad y dirección: el servidor no da arrendador, canon ni foto.
- Verificar conserva la cuenta regresiva para pedir otro código y el plazo de 10 minutos.
- El asistente conserva su texto fijo (no envía ni aprueba, no reemplaza a un abogado) y la nota del dictado.
- «Revisar contrato» y «Guardar borrador» van uno debajo del otro, para que quepan con letra grande.
- El botón de enviar es un ícono; el lector de pantalla sigue diciendo «Enviar pregunta».
- La gráfica del asistente es la misma de Ingresos (`ColumnasPorMes`).

### Borrado
`v5/acceso/`, `v5/asistente/`, `componentes/asistente/`, `CampoCodigoSeisDigitos`, `assets/bienvenida/`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/accesoRediseno` | Reescrita: mapa de entradas, rol por radio y registro. Salen las del carrusel; se comprueba que nada avanza solo | El carrusel ya no existe |
| `src/__tests__/{acceso,loginE2b,recuperacion,verificacion,apkDemo}` | Textos y botones | Pantallas 1–6 |
| `src/__tests__/pantallas` | Texto o etiqueta propia de Bienvenida, Registro y Login del inquilino | Pantallas 1–3 |
| `src/__tests__/activacion` | Textos y pie fijo. Entran Volver, «Ya tengo una cuenta» y sin datos | Pantallas 7 y 8 |
| `componentes/__tests__/CampoFormulario` | El campo de 6 dígitos tiene otro nombre; entran las casillas y el campo grande | Pantallas 5–7 |
| `src/__tests__/asistente{Pantalla,Memoria,Reintento,V2}` | «Nueva conversación» es «Empezar de nuevo»; Enviar se busca por su etiqueta; las sugerencias se cuentan por fila | Pantallas 12 y 87 |
| `src/__tests__/asistenteTarjetas` | Rojo v6, barras v6; se comprueba que no hay dibujo junto a cifras | Pantalla 12 |
| `src/__tests__/asistentePuntaAPunta` | «Ya tiene contrato» va con la dirección. Entran emergencia por el campo, en sí y en no | Pantallas 12 y 87 |
| `src/asistente/__tests__/respuesta` | Entran los seis casos de emergencia | Campo nuevo |
| `src/pruebas/pantallas` | `botonDe` encuentra también botones que solo llevan ícono | Botón de enviar |

### Verificación
`tsc` y `lint` limpios. En verde, por archivos: todas las pruebas de entrada, asistente, `pantallas`, `layout`, `portalInquilino`, `portalAcciones`, `navegacionArrendador`, `src/asistente`, `src/inicio` y `src/componentes`. No se ha visto en un teléfono.

## F8 · Cierre — hecha

- Todo usa las piezas v6. Desaparecen `componentes/v2/` y `componentes/v5/`; `src/tema.ts` solo tiene la v6.
- `RV6-inventario.md`: las 135 funciones tienen «Dónde quedó», comprobado contra el código.
- Los once errores del LEEME §9 quedaron resueltos (tabla en `RV6.md`).
- Se midió cada pantalla que abren las pruebas (1.162 estados) a 360 dp, con letra normal y al 130 %. El medidor calcula la distribución y el ancho real de Figtree; no reemplaza el teléfono.

### Errores encontrados y corregidos
| Qué pasaba | Arreglo | Prueba |
|---|---|---|
| El correo viajaba en la dirección de Recuperar, Restablecer, Verificar y Entrar; el código del contrato, en la de Entrar. Venía de `main` | Pasan por memoria, de un solo uso (`src/sesion/correoEnCurso.ts`) | `correoEnCurso`, `acceso`, `recuperacion`, `verificacion`, `activacion` |
| Al corregir un contrato, «Se generó una versión nueva…» quedaba con ancho cero: no se veía. Fallaba con cualquier letra | `ResultadoAccion` y `Aviso` ocupan todo el ancho | `letraGrande` |
| Al corregir la cédula, el resultado mostraba dos botones principales | «Enviar por WhatsApp» es el único principal; «Volver al contrato» es secundario | `terminacionCorreccion` (el flujo); la cuenta de botones se midió aparte |
| La vibración de confirmar se había perdido al cambiar el sello | Vuelve en `ResultadoAccion` y al aprobar o rechazar un pago | `piezasContrato`, `pagosArrendador` |
| Con letra al 130 % se partían «septiembre», «Comprobar», «Habitaciones» y títulos con dibujo | Menos cosas por fila y dibujos más pequeños (`useEspacioJusto`, `cabenLasPalabras`) | `letraGrande` |
| Ingresos podía decir «4200 % más» contra un año casi vacío | Por encima de 200 %, la diferencia va en pesos, con las cifras del servidor | `inicio/ingresos` |

### Decisiones
- El enlace `rentcheck://activar/<código>` sigue llevando el código: es el enlace que recibe el inquilino.
- Con letra grande, los meses van de a dos por fila y no de a tres.
- El título de las cabeceras con dibujo crece hasta el 130 % y la llave Bre-B hasta el 115 %. Los topes que ya había en otras piezas no cambian.

### Borrado
Carpetas `componentes/v2/`, `componentes/v5/`, `componentes/avatar/` y `componentes/iconos/`; `Boton`, `BotonIcono`, `ChipEstado`, `ControlSegmentado`, `EsqueletoCarga`, `Indicador`, `Marca`, `Texto` y `estados.ts`. Lo que seguía en uso se mudó a `componentes/v6/`.

Funciones sin uso: en `panel/presentacion`, `escalarBarras`, `textoVariacion`, `agruparPorInmueble`, `ventanaDeUnidad`, `descripcionDeInmueble`, `ETIQUETA_ESTADO_UNIDAD`; en `pagos/presentacion`, `fotoDeUnidad`, `estadoEnTexto`, `ventanaDelMes`, `ventanaDePeriodo`, `selloDeRecibo`; en `contratos/lectura`, `textoDiasRestantes`, `textoChipContrato`, `ESTADO_PAGO_FILA`; en `inquilino`, `textoVencidosPanel`, `textoPuntualidad`, `descripcionContrato`; y `deudaDeEstadoCuenta`, `estadoYFecha`, `distintivoArreglo`, `estadoArreglo`, `textoOcupacion`, `textoContratosVencidos`, `ETIQUETA_USO`, `textoCanon`, `contarSegmentos`.

Dependencias: `@expo-google-fonts/{manrope,bricolage-grotesque,ibm-plex-mono}`.

Sin uso ya desde `main`, no se tocaron: `mensajeDeErrorAsistente`, `yaSeRecordoHoy`, `FRASE_ESTADO`, `PeriodoIngresos`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| Las suites que simulaban `componentes/Indicador` (unas 50, casi todas en `src/__tests__`) | Sale ese `jest.mock`; cambian rutas de importación | La pieza ya no existe; las demás se mudaron a `v6/` |
| `componentes/__tests__/{Boton,ChipEstado,estados}`, `v2/__tests__/{componentesV2,ventanaV5,GraficaBarrasPeriodo}`, `v5/__tests__/{controles,textosYFilas,troquel}` | Salen | Probaban solo piezas borradas; las que las reemplazan se prueban en `v6/__tests__` |
| `v2/__tests__/piezasRD2` → `v6/__tests__/hojaYEsqueleto`; `v5/__tests__/pantallaV5` → `pantalla`; `objetos` → `tarjetaLlave` | Se mudan; salen los casos de Papel, Sello, MesaCaptura, FranjaFoto y troquel | Piezas borradas |
| `v5/__tests__/{avisoSinConexion,estadosDeBorde,vibrar}`, `v5/arreglos/__tests__/textos`, `v5/cuenta/__tests__/cuenta`, `contratos/__tests__/opcionesV5` → `opcionesContrato` | Se mudan. De `textos` salen los casos de dos funciones borradas | Mudanza |
| `src/__tests__/alertas` | La campana es la píldora «Avisos» con su punto | Pieza v6 |
| `src/__tests__/recordatorioCobro` | Usa `useRecordatorio` desde un componente de prueba. Sale «la pantalla puede explicar el horario por su cuenta» | El botón viejo ya no existe; horario, una vez al día y número válido se conservan |
| `componentes/__tests__/PortadaInmueble` | Cuenta solo imágenes con dirección | El marcador ahora es un dibujo |
| `src/__tests__/asistenteContrato` | Un color de la v6. En «no se pudo ni verificar», solo falla `/contratos` y lo demás responde como siempre | Tokens viejos borrados. La prueba fallaba a veces con el PC cargado: el primer cobro llegaba tarde y recibía una lista vacía. Comprueba lo mismo |
| `alertas/presentacion`, `cobro/recordatorio`, `contratos/{lectura,logica}`, `inicio/cobrar`, `inmuebles/etiquetas`, `inquilino/{miPanel,portal}`, `mantenimiento`, `pagos/presentacion`, `panel/panelV2` | Salen los casos de funciones borradas | Ya no se usan |
| `src/__tests__/{acceso,loginE2b,recuperacion,verificacion,activacion,pantallas}` | El correo y el código llegan por memoria; se comprueba que no van en la ruta | Seguridad |
| `v6/contratos/__tests__/piezasContrato`, `src/__tests__/pagosArrendador` | Entra la vibración | Se había perdido |
| `src/inicio/__tests__/ingresos` | Entra el año casi vacío | LEEME §9 |

Nuevas: `v6/__tests__/letraGrande`, `src/sesion/__tests__/correoEnCurso`.

### Verificación
Corrida el 24 de diciembre de 2026: `tsc`, `lint` y las dos mitades, sobre `6ebc2e2`; `expo-doctor` y el export, sobre `04467ce`. Entre los dos solo cambió una prueba.

```
> npx tsc --noEmit
(sin salida; código 0)

> npm run lint
> expo lint
env: load .env
env: export EXPO_PUBLIC_API_URL
(sin avisos)

> npx jest --maxWorkers=2 --shard=1/2
Test Suites: 87 passed, 87 total
Tests:       1654 passed, 1654 total
Snapshots:   0 total
Time:        83.961 s, estimated 93 s
Ran all test suites.

> npx jest --maxWorkers=2 --shard=2/2
Test Suites: 87 passed, 87 total
Tests:       1831 passed, 1831 total
Snapshots:   0 total
Time:        146.577 s, estimated 152 s
Ran all test suites.

> npx expo-doctor
Running 20 checks on your project...
19/20 checks passed. 1 checks failed. Possible issues detected:
✖ Check that packages match versions required by installed Expo SDK
12 packages out of date.

> npx expo export --platform android --output-dir ..\_reportes\_export-rv6
_expo/static/js/android/entry-93249c0f3d3c12f3207f8eb195f82cb6.hbc (5.8MB)
Exported: ..\_reportes\_export-rv6

> git status --short
(antes de escribir este reporte, limpio)

> git diff --shortstat main...HEAD
 623 files changed, 29787 insertions(+), 30333 deletions(-)
```

El único punto de `expo-doctor` son las versiones de paquetes de Expo, que van en `chore-expo`. El bundle de Android pesa 5,8 MB y la carpeta exportada completa, 7 MB; ya se borró.

No se ha visto en un teléfono desde F3.

## Siguiente paso
Recorrer la app en el teléfono con la lista de `RV6.md` §10. Después, fusionar lo decide Jesús.
