# RentCheck v6 — guía de implementación en la app

> **El aspecto y el orden vigentes están en `docs/diseno/ea1c/`** (EA1-C, 25/12/2026). Lo de aquí sirve donde ese paquete no diga otra cosa.
>
> Aprobada por Jesús el 23/12/2026. En **aspecto y estructura** reemplaza a `docs/diseno/v5/LEEME-implementacion-v5.md`.
> **Las reglas de negocio no cambian.** Si la maqueta contradice lo que hace hoy el código, gana el código: se conserva el comportamiento y se anota en el reporte.

## 1. Qué hay en este paquete
| Ruta | Para qué |
|---|---|
| `pantallas/NN-id.jpg` | Las 92 pantallas, 360 de ancho a doble resolución. Es la referencia visual |
| `pantallas/sin-foto/` | Las mismas pantallas cuando el inmueble o la unidad no tienen foto |
| `maqueta/index.html` | Estilos exactos (tamaños, radios, colores, espacios). Los de la app empiezan en el comentario «piezas de la app»; lo anterior es el marco de la maqueta y no se copia |
| `maqueta/base.js`, `graficas.js`, `p-*.js`, `datos.js` | Cómo se arma cada pieza y qué texto lleva cada pantalla. **No es código para copiar** |
| `maqueta/iconos.js` | Íconos de línea Phosphor (MIT), `viewBox="0 0 256 256"`, relleno |
| `maqueta/img/` | Dibujos propios. **Los `f_*.webp` son fotos de ejemplo de internet: no van en la app** |

Los nombres, valores y fechas de la maqueta son inventados. El interruptor «Con fotos», «Cómo se llega», la numeración y las vistas «Todas / Mapa / Piezas» son de la maqueta, no de la app.

## 2. Sistema

### Colores
| Rol | Valor |
|---|---|
| Fondo | `#FFFFFF`; relleno suave `#F3F5F4`; separador `#E7EBE9` |
| Tinta: texto y botón principal | `#0F1A17`; texto de apoyo `#56615D` |
| Marca | ámbar `#FFC443`; suave `#FFEDC2` |
| Debe, urgente, efecto legal | `#B42318` sobre `#FDECEA` |
| Al día, resuelto | `#0B6B4F` sobre `#DDF1E6` |
| Por revisar, en curso | `#1F5C99` sobre `#E3EEF9` |
| Temas | cielo `#CFE6F5`, menta `#CDEBDA`, durazno `#FFDFD1`, gris `#E4E9E7` |
| Edificio de pagos | `#2F6694` |
| Gráficas | dato `#2366A8`; año anterior `#8A9591` |

**Color por tema:** ámbar = inicio y cuenta; cielo = inmuebles y meses de pago; menta = resultado bueno; ámbar suave = contrato; durazno = arreglos y terminar; `#FDECEA` = deuda o problema. El color nunca va solo: siempre lleva palabra.

### Letra
Solo **Figtree** (`@expo-google-fonts/figtree`, pesos 400, 500, 600, 700 y 800), cifras tabulares. Cabecera 30–32/800; cifra principal 42–46/800; lugar 29/800; sección 22/800; fila 19/700; botón 19/700; apoyo 16; mínimo 14 (solo barra inferior 13). Nada de mayúsculas sostenidas, monoespaciada ni numerar lo que no son pasos.

**Dinero:** `$2.550.000`, sin espacio, y nunca se parte en dos líneas (`numberOfLines={1}` con `adjustsFontSizeToFit` y mínimo 0.7).

### Forma
Fondo blanco sin cajas para el texto. Solo tiene forma lo que es un objeto: recibo, contrato, comprobante, llave Bre-B, mensaje. Franjas de color de lado a lado con esquinas inferiores de 30. Sin sombras, salvo papel y hojas. Área táctil mínima 48.

## 3. Piezas (`src/componentes/v6/`)

| Pieza | Regla |
|---|---|
| **Cabecera Título** | Formularios y listas: blanca, «Volver» escrito, título y una línea de apoyo. Sin dibujo |
| **Cabecera Cifra** | Todo lo de plata: frase corta, cifra, explicación. **Nunca un dibujo ni una foto al lado de la cifra** |
| **Cabecera Lugar** | Inmueble o unidad. Con foto: de lado a lado, 214 de alto, y la franja sube 28. Sin foto: franja de color con el dibujo del tipo a la derecha |
| **Cabecera Momento** | Inicio, Cuenta, arreglos, entrar y lo que tiene efecto legal: franja de color con un dibujo |
| **Escena** | Edificio con ventanas, solo para meses de pago |
| **Botón** | Píldora de 64: etiqueta y, si ayuda, segunda línea que dice qué va a pasar. A la derecha un círculo ámbar de 48 con el ícono de la acción (flecha = sigue, visto = confirma, más = crea, x = cancela). Secundario: borde de 2 y círculo gris. Rojo: solo efecto legal o rechazo. **Un solo principal por pantalla.** Al presionar, el círculo crece y llena el botón (180–220 ms, `Animated` con driver nativo); con «reducir movimiento» solo cambia el color |
| **Botón doble** | Llamar / Escribir en una sola píldora partida |
| **Enlace** | Texto subrayado para lo menos usado |
| **Barra de opciones** | Opciones cortas que caben en una fila. Nunca se parte una palabra: si no caben, se usan opciones sueltas |
| **Opciones sueltas / lista con círculo / interruptor / casilla** | Según `base.js` (`op`, `rad`, `sw`, `chk`) |
| **Fila** | Imagen 62, nombre 19/700, apoyo 16, flecha. Mínimo 76 de alto |
| **Pendiente principal** | Lo primero que toca hacer, una sola vez por pantalla |
| **Cuadrícula** | Lugares u objetos para escoger; el objeto es el botón |
| **Pasos** | Lo que pasa en orden: «Qué va a pasar», «Cómo va» |
| **Aviso** | Sin fondo si solo informa; franja de lado a lado si hay que atenderlo |
| **Papel** | Recibo (borde troquelado), contrato y hoja que se va escribiendo |
| **Hoja inferior** | Confirmaciones. Se cierra con el botón atrás |
| **Barra inferior** | Dibujos, no íconos: activo a color y con raya arriba; los demás en gris. Insignia roja en Pagos |
| **Lugar** | Un solo componente para foto o dibujo, en los tamaños 62, 72, 118 y tarjeta. Si la foto falla, renueva la URL una sola vez y, si no, muestra el dibujo |

### Piezas de EA1 (etapas 1 a 3)
| Pieza | Regla |
|---|---|
| **Dos versiones** (`DosVersiones`, `pagos/Aclarar`) | «No coinciden»: dos papeles iguales y la balanza en la mitad. Sin color de culpa y sin decir quién tiene la razón. La misma pieza en un pago y en el saldo de antes, para los dos roles |
| **Tablero** | Una casilla por cosa del mes: dibujo, valor y estado escrito. Sin recibo es gris, no es deuda |
| **Factura cortada** (`FacturaCortada`) | El recibo partido en tiras, la propia en ámbar. A quien vive ahí, los demás le salen como «Otra unidad», sin nombre ni valor |
| **Contador** | Cuántas personas: menos, número y más |
| **Línea de historia** (`LineaHistoria`) | Un objeto por cosa y el camino entre ellos. El texto es el del servidor |
| **Papel de cierre** (`Cierre`) | Un renglón por cosa. El sello solo sale si todo está pagado y sin desacuerdos |
| **Descargar PDF** (`DescargarPdf`) | Se baja con la sesión, abre compartir y no deja copia |
| **Formulario / Grupo de campos** | Marco de todo formulario: título, campos y pie que el teclado no tapa |
| **Escoger zona** (`contratos/EscogerZona`) | El lugar de una foto por su dibujo; «Otra» se escribe. En la entrega y en la ficha |
| **Con arriendo / Con recibo** | De qué arriendo o de qué recibo se habla. Cargan, dicen el error y sirven a las pantallas que lo comparten |

### Imágenes
- `Lugar`: APARTAMENTO y HABITACION → `habitacion`, `habitacion2`…`5` (cambia por orden dentro del inmueble; el color no significa nada); CASA → `casa`; LOCAL → `local`; PARQUEADERO → `parqueadero`; inmueble con más de una unidad → `edificio`; con una sola → el de su unidad.
- `Objeto`: una función o una cosa. Nunca lo reemplaza una foto.
- `Ventana` (`v_pago`, `v_debe`, `v_revision`, `v_futuro`): un mes. Solo en pagos.
- Ícono de línea: solo dentro de botones.
- Los dibujos son decorativos: ocultos al lector de pantalla; el texto dice todo.

### Ventanas y estados del período
| Estado del servidor | Ventana | Texto |
|---|---|---|
| Pagado | `v_pago` | Pagó |
| Vencido | `v_debe` | Debe |
| Parcial | `v_debe` | «Debe» y, al tocar, cuánto abonó y cuánto falta |
| En revisión | `v_revision` | Por revisar |
| Por venir, sin vencer | `v_futuro` | Aún no toca |
| Fuera del contrato | hueco vacío | — |

## 4. Reglas de escritura
- Palabras de todos los días. **Los textos con efecto legal conservan sus términos exactos** (terminación por mutuo acuerdo, Ley 820, arts.): se copian del código actual.
- El nombre de la unidad es texto libre: no se antepone artículo ni género («contrato de Apto 202», no «del»), no se asume que tenga número y admite dos líneas.
- No se asume el género de las personas («Quien arrienda», «Todavía no ha entrado»).
- «Atrasado» se cuenta por contratos, no por personas.
- «Abierto» al volver de WhatsApp; nunca «Enviado».

## 5. Pantallas y rutas
La ruta es la propuesta. Si en el código hay una forma con menos riesgo, se usa esa y se anota. **Los enlaces viejos siguen funcionando**: una ruta que se une a otra redirige.

### Arrendador, día a día
| N.º | Ruta | Notas |
|---|---|---|
| 10, 9 | `(pestanas)/panel` | 9 = sin inmuebles. Recibido, por revisar y falta: de `recaudo`. «Hoy te toca»: la cola de `src/inicio/cola.ts`, el primero como pendiente principal. Asistente solo si la IA está activa |
| 11 | `alertas-arrendador` | Agrupados por Hoy / Esta semana / Antes; cada aviso con el dibujo de su tema |
| 14 | `(pestanas)/pagos-arrendador` | Ya no hay pestañas internas: «Te toca revisar», «Mes a mes» y «Más». Primero quienes deben y lo que hay que revisar; los que están al día detrás de «Ver a los que están al día» si son más de 8 |
| 40 | `contrato/[id]/estado-cuenta` | Todos los meses en ventanas; al tocar uno, su detalle y su recibo. Aquí viven recibos y descarga |
| 13 | `cobrar` con `contratoId` | Mensaje para una persona. Conserva `useRecordatorio` (horario, una vez al día, número válido), «Abierto» y seguir con quien sigue. Sin `contratoId`, `/cobrar` lleva a Pagos |
| 15–19 | `pago/[id]` | Todas las reglas actuales: coincidencias, datos legibles, motivos, duplicados, hoja de confirmación |
| 20 | ruta nueva `pagos-no-aprobados` | La lista «Rechazados» |
| 21 | recibo en papel | Descargar, compartir, verificar y copiar huella |
| 22 | `ingresos` | Ver §7 |

### Inmuebles, arreglos y cuenta
| N.º | Ruta | Notas |
|---|---|---|
| 23, 24 | `(pestanas)/inmuebles`, `inmueble/[id]` | Un inmueble con una sola unidad abre directo la unidad. Matrícula, estrato y eliminar pasan a Editar (29). La descarga de documentos, si existe, se conserva |
| 25, 26 | `inmueble/[id]/unidad/[unidadId]` | 26 = libre: precio, datos, quién vivió antes, «Sugerir precio» y «Arrendar» |
| 27 | ruta nueva `inmueble/[id]/unidad/[unidadId]/precio` | Ver §8 |
| 28–31 | formularios de inmueble y unidad | Mismos campos y validaciones de hoy. **La ficha y sus fotos van aparte** (EA1, abajo) |
| 32–34 | `mantenimiento`, `mantenimiento/[id]` | El servidor no da título: se usa la descripción (dos líneas). Dibujo por palabra clave de la descripción; si no se reconoce, `herramientas`. 34 = los resueltos |
| 35, 36 | `(pestanas)/mas-arrendador`, `perfil` | Cuenta ya no repite Arreglos, Ingresos, Avisos ni Asistente: viven en Inicio y Pagos |

### Contratos
| N.º | Ruta | Notas |
|---|---|---|
| 37 | `(pestanas)/contratos-arrendador` | Activos, por empezar y terminados; borrador a medias; buscador |
| 38, 52, 53 | `contrato/[id]` | Según el estado del contrato. Avisos y solicitudes propios se pueden cancelar, como hoy |
| 39 | `contrato/[id]/documentos` | Todos los datos en papel (partes, arriendo, garantías, condiciones, subidas), enviar, PDF, versiones anteriores y «Falta un documento» |
| 42 | ruta nueva `contrato/[id]/paz-y-salvo` | Se saca de Documentos. Conserva lista, descargar, verificar, emitir y el motivo cuando no se puede |
| 41 | `contrato/[id]/inventario` | Las zonas y la subida quedan igual. En la entrega se pueden traer las fotos de la ficha (EA1) |
| 43 | `contrato/[id]/acceso` | Copiar, nuevo código, WhatsApp, QR y vencimiento |
| 44 | hoja o ruta de «Cambiar o terminar» | Solo las opciones que el servidor permite |
| 45–50 | `incremento`, `prorroga`, `corregir`, `corregir-inquilino`, `terminacion`, `aviso` | «Qué va a pasar» antes de confirmar; casilla y botón donde hoy existen |
| 51 | resultado | `ResultadoAccion` |
| 54–67 | `contrato/nuevo`, `creado` | Ver §6 |

### Inquilino
| N.º | Ruta | Notas |
|---|---|---|
| 68 | `(pestanas)/mi-panel` | Debe, por pagar, en revisión, no aprobado, pagado o sin contrato: un solo botón según el caso |
| 69 | cómo pagar (hoy dentro del inicio) | Llave, valor y referencia para copiar |
| 70–72 | `reportar-pago` | Mismo flujo, con o sin IA, y «Prefiero escribirlos» |
| 73 | motivo cuando no se aprueba | |
| 74, 75, 76 | `(pestanas)/pagos` | Meses en ventanas, lo enviado y el recibo. `mi-contrato/[id]/estado-cuenta` y `/recibos` se unen aquí |
| 77–79 | `mi-contrato/[id]` | Datos, documentos, fotos de entrega y paz y salvo |
| 80–83 | `aviso`, `terminacion` | 80 pregunta cuál de las dos |
| 84–86 | `(pestanas)/solicitudes`, `nueva-solicitud`, `solicitud/[id]` | El tipo de daño (85) solo ayuda a escribir la descripción y a elegir el dibujo; no se envía como campo |
| 88–92 | `alertas`, `mas`, `mi-perfil`, `mis-contratos`, `agregar-contrato` | |

### Entrada y asistente
| N.º | Ruta | Notas |
|---|---|---|
| 1 | `(auth)/index` | Dibujos en vez de las fotos. Se borra `assets/bienvenida/` |
| 2–8 | `login-*`, `registro-arrendador`, `verifica-correo`, `recuperar-contrasena`, `restablecer-contrasena`, `activar` | El rol siempre es explícito; nunca se prueba un rol y luego el otro |
| 12, 87 | `asistente-arrendador`, `asistente` | Tarjetas, borradores, fuentes legales, emergencia y sugerencias: todo lo de hoy |

### EA1: etapas 1 a 3
Lo que tiene dos lados es la misma pantalla en `/contrato/[id]/…` y en `/mi-contrato/[id]/…`.

| N.º | Ruta | Notas |
|---|---|---|
| 141–148 | `me-pago`, `pago/[id]`, `pago/[id]/anular`; `como-pagar`, `reportar-pago` y `enviado/[id]` | Anotar, efectivo, desacuerdo y anular |
| — | `contrato/existente`, `…/saldo`, `mi-contrato/[id]/abonar` | Un arriendo que ya existe, en tres pasos, y el saldo de antes |
| — | `enlaces` | La dirección de un enlace se ve una sola vez |
| — | `(auth)/registro-inquilino`, `tus-datos`, `mis-datos`, `avisos-celular`, `mis-avisos` | Cuenta, política y avisos |
| — | `inmueble/[id]/unidad/[unidadId]/{ficha,fotos,foto}` | La ficha del lugar |
| 156–161 | `…/{al-dia,servicio,subir-recibo,pago-recibo,anular-recibo}`, `unidad/[unidadId]/{servicios,quien-paga}` | Todo al día |
| 162–167 | `inmueble/[id]/{compartidos,compartido,regla,repartir}`, `recibo-compartido/[id]/…`, `mi-contrato/[id]/{partes,parte,reclamar}` | El recibo que se reparte |
| 110, 133, 168, 169 | `…/{historia,cierre}` | Historia y cierre del mes |
| 108, 109, 42, 170 | `por-decidir`, `contrato/[id]/{decidir,paz-completo,hoja-empresa}` | Contratos por decidir y paz y salvo completo |

## 6. Nuevo contrato: de 6 a 8 pasos
Qué · Quién · Cuánto · Fechas · Cómo paga · **Respaldo** · **Reglas** · Leer y crear. La hoja de arriba se escribe con cada respuesta.
- Respaldo y Reglas salen de «Garantías y condiciones», que hoy está en Revisar. **El cuerpo de la petición no cambia:** la app une las respuestas en `datos_fiador_o_poliza` y `condicionesParticularesTexto`.
- Las dos son opcionales y se pueden saltar. Lo escrito a mano o traído por el asistente nunca se pierde ni se sobrescribe: si el texto existente no se puede repartir en opciones, se muestra completo en el campo libre.
- Las frases de las reglas (mascotas, servicios, administración, subarriendo) no deben contradecir la plantilla. En Quién y Reglas no se promete nada que el servidor no guarde.
- El depósito solo aparece donde hoy se permite; en vivienda se explica por qué no va.
- Borradores guardados con la versión de 6 pasos se abren sin perder datos.
- Se conserva todo: borrador cifrado, retomar, salir, tope legal con confirmación, primer cobro del servidor, errores que llevan a su paso, verificación cuando no se sabe si se creó.

## 7. Ingresos (22)
- `Este año` usa `anio.meses` y `por_inmueble[].meses`, que van **de enero al mes actual**. `3 meses` y `6 meses` usan `tendencia`, que solo trae totales.
- Escala en pesos, marca del año anterior y promedio. Tocar o arrastrar sobre un mes cambia la cifra grande y «de dónde salió». El arrastre es horizontal y no bloquea el desplazamiento de la pantalla.
- Tocar un inmueble filtra la gráfica; con «Ver todo» se vuelve.
- **No se inventan cifras.** Sin año anterior no hay marca ni porcentaje. En un mes del año pasado no hay desglose por inmueble: esa parte se oculta. En enero abre en `6 meses`.
- El mes en curso no se compara como si estuviera completo: «El mes va en curso».
- «Ver como lista» muestra lo mismo en renglones, y es también la versión para lector de pantalla.

## 8. Sugerir precio (27)
`POST /unidades/{id}/precio-sugerido`, cuerpo opcional `{ descripcion?, comparables?: [{ canon_centavos, area_m2? }] }` (máximo 600 caracteres y 5 comparables). No guarda nada.
1. **Datos (opcional):** «Cuéntanos cómo es» y «Arriendos parecidos que conoces». Se puede pedir sin llenar nada.
2. **Resultado:** `sugerido_centavos` en grande, `rango` en la gráfica, `tope_legal`, `explicacion` tal como llega, `anclas` y `ajustes` en filas con dibujo y porcentaje. «Es una estimación, no un avalúo» siempre visible.
3. La gráfica usa solo lo que llega: rango, sugerido y tope. **Los puntos «Parecidos» de la maqueta solo se dibujan con los comparables que escribió la persona**; los propios no llegan uno por uno.
4. `confianza: SIN_DATOS`: sin cifra; dice qué falta y ofrece escribir un arriendo parecido.
5. `rango` nulo, tope que no aplica o no se puede calcular (`motivo_sin_tope`), advertencias, 429 y error: cada uno con su texto.
6. «Usar $X»: hoja de confirmación y guarda el precio de la unidad con la mutación que ya existe. No toca ningún contrato.
7. Solo arrendador, solo desde la unidad libre. El inquilino nunca ve el tope legal.

## 9. Errores de la v5 que deben quedar resueltos
| Pantalla | Error |
|---|---|
| Pagos, Arreglos | Palabras partidas en los selectores |
| Ingresos | Moneda pegada a otra palabra, meses cortados, porcentajes absurdos contra un año casi vacío |
| Inicio, Revisar, Mis pagos | El signo $ en una línea y la cifra en otra |
| Contrato | Días restantes repetidos; «Próximos pagos» mostraba los vencidos |
| Nueva solicitud | Dos círculos por cada urgencia |
| Arreglos | La sangría cambia cuando falta la foto |
| Cuenta del inquilino | Interruptor fuera de la paleta |
| Inicio del inquilino | Campana casi invisible |
| Bienvenida | «Diagnóstico» y «Galería» solo con `__DEV__` |
| Transiciones | Pantalla vacía antes del esqueleto |
| Alertas | Avisos con la misma hora y la misma etiqueta sin agrupar |

## 10. Lo que no está dibujado
Se resuelve con las mismas piezas: carga (esqueleto con la forma de la pantalla), error con reintentar, sin conexión con datos guardados, vacío que dice qué hacer, «Conectando con el servidor», sesión vencida, cancelar un aviso o solicitud propios, contrato creado sin confirmar, cédula faltante en el perfil, terminación solicitada por la otra parte, varios contratos del inquilino, más de 50 morosos.

## 11. Lo que viene después y no va aquí
Portal de búsqueda, mensajes, pago en línea y avisos que lleguen al celular (la app todavía no lo registra). No dejar botones, campos ni textos de esas funciones.
