# EA1-C · Progreso (fases C2 a C9)

Encargo: `..\_diseno\app\EA1C-ENCARGO.md`. Diseño: `docs/diseno/ea1c/`. Rama `feat/ea1-etapas-1-3`. Sin push ni merge.
Si la sesión se corta, se retoma en la primera fase sin marcar.

| Fase | Qué | Estado | Etiqueta |
|---|---|---|---|
| C1 | Conexión (65e055a y 6e69ea2) | Hecha | `ea1c-c1`, `ea1c-c1b` |
| C2 | Figuras y piezas | Hecha | `ea1c-c2` |
| C3 | Inicio y «Busca o pregunta algo» | Hecha | `ea1c-c3` |
| C4 | Inmuebles y el lugar | Hecha | `ea1c-c4` |
| C5 | Pagos y el mes | Hecha | `ea1c-c5` |
| C6 | Contratos y papeles | Hecha | `ea1c-c6` |
| C7 | Arreglos, servicios, Cuenta y lo demás | Pendiente | `ea1c-c7` |
| C8 | Que cualquiera la pueda usar | Pendiente | `ea1c-c8` |
| C9 | Cierre e inventario | Pendiente | `ea1c-c9` |

## Línea base (6e69ea2, 25/12/2026)

- `npm run lint`: salida 0, sin avisos. `npx tsc --noEmit`: salida 0.
- `npm test`: 196 suites, 4088 pruebas, 263 s. **19 fallaron, todas en `ea1PagosArrendador`**, por tiempo agotado (5 s) mientras el
  equipo hacía otra cosa; sola pasa 21 de 21, y el mismo commit había dado 4088 de 4088 en 218 s el mismo día.
- `assets/v6`: 695.202 bytes (675.208 sin `barra/`).
- Peticiones al abrir (de `ea1cCaida.test.tsx`): ver «Peticiones» abajo.

## Lo que decidí solo

- C2 · El ladrillo se repite con copias de la imagen y no con `resizeMode="repeat"`: eso no se podía comprobar aquí en Android.
- C2 · «Nada de fondos de color detrás de una figura» se aplicó también a las caras, las tarjetas y las portadas sin foto.
- C2 · `Fachada` (en `Escena.tsx`) reemplaza a `VentanasGrandes`: los meses y las personas usan la misma pieza.
- C2 · El botón solo admite los íconos que permite el encargo; los demás se quitaron de cada llamado. El renglón de apoyo de un
  botón (`detalle`) quedó solo donde cambia la decisión, y va encima.
- C3 · Quien vive ahí tiene su «¿Qué quieres hacer?» en `/mi-que-hacer`: dos grupos de rutas no pueden compartir `/que-hacer`.
- C3 · La puerta Arreglos dice «3 por hacer» cuando ninguno es urgente. La puerta Contratos abre «Contratos por decidir» si los hay.
- C3 · Los nombres de la escena salen de lo que ya está en memoria; si no están, se dice el lugar. No se pide nada nuevo.
- C3 · Cuando la fecha límite es hoy, la escena de quien paga dice «hasta hoy». Se quitó «Faltan N días» (la fecha ya lo dice).
- C3 · «¿Qué quieres hacer?» pide la lista de contratos y de inmuebles una vez, si no están; la búsqueda no las espera.
- C3 · El buscador no tiene en cuenta palabras de relleno («quiero sacar a mi inquilino» busca «sacar inquilino»).
- C3 · «Terminar el contrato» lleva por ahora al contrato; en C6 pasa a su página propia.
- C2 · Con letra grande, si el nombre de una puerta no cabe en dos renglones, la puerta va en una fila con la figura al lado.
- C4 · El servidor exige la matrícula para crear un inmueble y, en vivienda, área, habitaciones, baños y personas para crear una
  unidad: esas preguntas siguen a la vista. Se dice «Parqueo» y no «Parqueadero», que se partía con letra 1,6.
- C4 · Los cuatro números de una vivienda viven en «Datos» y no se repiten en «Lo que preguntan antes de arrendar».
- C4 · «Recibos que se reparten» no dice quién falta: habría que pedir más al servidor.
- C4 · La puerta Arreglos abre siempre la lista de esa unidad (antes, si había uno solo, se abría ese). La foto de la lista pasó de
  Editar a Fotos. Se quitaron el resumen «3 inmuebles, 4 unidades» y la señal «Al día».
- C4 · Estrato y ciudad se proponen con los del primer inmueble que ya está en memoria: no se pide nada.
- C3 · La miniatura del Inicio ya no usa como respaldo la foto que traen los pagos. El plazo del contrato se ve en Mi contrato.
- C5 · Un mes puede mostrar cinco servicios (la administración es uno de ellos): son los del servidor, no puertas de una sección.
- C5 · «Está bien» solo sale en meses terminados, aunque la captura de diciembre muestre el resumen: es la regla de hoy del servidor.
- C5 · La pantalla del mes espera a saber si hay un pago por revisar antes de ofrecer «Cobrar».
- C5 · «Te pagó» queda abierta: nadie ha dicho cómo, y no se supone. Con transferencia no se pregunta quién la entregó.
- C5 · «Van $X en este contrato» salió de Mis pagos (R24); la puntualidad quedó como texto debajo de la leyenda.
- C5 · Al enviar un comprobante siguen las tres formas de hoy: tomar foto, elegir foto y PDF.
- C5 · «Enlaces que enviaste» pasó de Pagos a Cuenta; en C7 queda en «Quién ve lo tuyo».
- C5 · La cifra grande de anotar o pagar en efectivo crece hasta 1,25: con más, «10.300.000» se partía en dos renglones.
- C6 · Los contratos por empezar van con los activos, al final y con «Desde enero». Buscar encuentra también los terminados.
- C6 · El saldo vencido no se dice en la lista de Contratos (está en Pagos y en la unidad); sí en Terminados.
- C6 · El contacto de un contrato vigente está en su unidad; en el contrato sale solo si terminó debiendo.
- C6 · «¿Te debía algo de antes?», de un arriendo registrado, quedó en los pagos de esa persona. «Cancelar mi solicitud de
  terminar» pasó a «Cambiar o terminar». `corregir-inquilino` lleva a `corregir`, que tiene la persona y el arriendo juntos.
- C6 · Corregir conserva «Cómo paga», que la captura no muestra: el servidor lo guarda aparte de a dónde se paga.
- C6 · Si al corregir se guarda una parte y la otra falla, «Guardar» repite solo la que falta.
- C6 · El paso 2 de un arriendo registrado conserva «Va hasta» y «La última subida fue», que la captura no muestra.
- C6 · Quien vive ahí copia los datos de pago en «¿Cómo pago?» y los lee en su contrato.
- Duda · En «¿Qué vas a agregar?» no hay una opción para quien tiene un solo apartamento.

## Pruebas que cambiaron

- C2 · `piezas`, `barraInferior`, `letraGrande`, `PortadaInmueble`: el aspecto nuevo (botón sin círculo, píldora ámbar, fachada en vez
  de ventanas sueltas, sin color detrás de la figura). `cuadernoArrendador` y `panelArrendador`: el renglón de apoyo del botón ya no
  está o va encima. Nueva: `piezasEa1c`.
- C3 · `panelArrendador`: el recaudo se prueba en «Lo que has recibido» y la lista de tareas en `/pendientes`; la escena y las puertas,
  nuevas. `asistenteEntrada`: la entrada se prueba en «¿Qué quieres hacer?». `inicio` y `miPanelInquilino`: textos de la escena y
  puertas. La foto del lugar que se renueva se prueba en `portalInquilino` (Mi contrato). Nuevas: `momento`, `buscar`, `ea1cBuscar`.
- C3 · `ea1cCaida`: Inicio baja de 5 a 4 peticiones y el de quien vive ahí de 9 a 8 (ya no se pregunta si la IA está activa).
- C4 · `unidadesPantallas`, `inmuebleDetalle`, `inmueblesLista`, `inmuebleCrear`, `inmuebleEditar`, `ea1Ficha`, `navegacionArrendador`,
  `presentacion`, `esquemas` y `consultas/inmuebles`: lo de cada unidad se prueba en sus puertas y en «El lugar»; las respuestas
  puestas, con «Cambiar». Nueva pantalla en `ea1Pantallas`: `lugar`.
- C5 · El tablero y el cierre se prueban en `ea1cMes` (nueva), con los enlaces viejos; `ea1Servicios`, `ea1Historia`, `ea1Reparto` y
  `ea1Caminos` llegan por ahí. Lo que decía cada mes al tocarlo se prueba abriendo la pantalla del mes: `cuadernoArrendador`,
  `misPagos`, `pagosInquilino`, `portalInquilino`, `accionesContrato*`. `pagosArrendador` y `pisos`: una ventana por persona.
- C5 · `ea1PagosArrendador`, `ea1PagosInquilino`, `reportar` y `revisionComprobanteIa`: las respuestas puestas, con «Cambiar».
  `cuadernoArrendador`: el canon, el día de pago y las fechas ya no van en los pagos; se prueban en Leer o enviar (C6).
- C5 · `ea1cCaida`: Mis pagos baja de 6 a 5 peticiones (los recibos se piden al abrir el mes).
- C6 · `contratosLectura`, `accionesContrato`, `accionesContratoRediseno`, `terminacionCorreccion`, `opcionesContrato`,
  `asistenteContrato`, `navegacionArrendador`, `ea1Caminos` y `portalInquilino`: lo que estaba en el contrato y en su hoja se prueba en
  Papeles, Cambiar o terminar, ¿Cómo termina?, Leer o enviar y Terminados. «Corregir inquilino» ya no es otra pantalla.
- C6 · `ea1Existente` y `contratoOchoPasos`: respuestas puestas. `piezasContrato`, `listaYDocumento` y `presentacion`: piezas nuevas.
- C6 · Nuevas: una parte del corregir falla y la otra queda; el paso 4 retomado sale respondido.
