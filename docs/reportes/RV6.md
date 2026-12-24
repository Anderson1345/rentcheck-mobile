# RV6 — Rediseño v6 de toda la app y «Sugerir precio»

Rama `feat/rv6-rediseno`, desde `main` b445cec. Sin push ni merge. El detalle de cada fase está en `RV6-progreso.md`.

**En corto:** las nueve fases están hechas y las comprobaciones automáticas pasan. El día a día del arrendador (F2) ya se revisó en el teléfono, sin correcciones. **Lo hecho desde F3 no se ha visto en un teléfono**: el recorrido está en el punto 10.

## 1. Estado por fase

| Fase | Qué es | Commit |
|---|---|---|
| F0 | Dibujos, tipos de la API e inventario | `2ebcbeb` |
| F1 | Sistema v6: colores, letra Figtree, piezas y galería | `5e78f2a` |
| F2 | Arrendador día a día | `3efc61f`, `4846e00` |
| F3 | Inmuebles, arreglos, cuenta y «Sugerir precio» | `ce217f6` |
| F4 | Contratos | `642af1c` |
| F5 | Nuevo contrato en ocho pasos | `327c4d1` |
| F6 | Inquilino | `16f4eae`, `b6a90e0` |
| F7 | Entrada y asistente | `aebf22b` |
| F8 | Limpieza, seguridad, letra grande y cierre | `0230853`, `88cf213`, `04467ce`, `6ebc2e2` y el de este reporte |

## 2. Qué cambió por rol y pestaña

**Arrendador** (Inicio, Inmuebles, Pagos, Contratos, Cuenta)
- **Inicio:** lo recibido del mes y «Hoy te toca», con lo primero como único botón principal. La cuenta nueva ve «Tres pasos y listo».
- **Inmuebles:** una tarjeta por inmueble con su estado en palabras; adentro, las unidades. En una unidad libre está «Sugerir precio».
- **Pagos:** sin pestañas internas. Cuánto le deben, qué revisar y el mes a mes en ventanas. Cobrar es de a una persona. Ingresos se abre desde aquí.
- **Contratos:** una sola lista; cada trámite explica qué va a pasar antes de confirmar. Crear uno son ocho preguntas y el contrato se escribe arriba.
- **Cuenta:** llave Bre-B, perfil y salir.

**Inquilino** (Inicio, Mis pagos, Arreglos, Cuenta)
- **Inicio:** el mes que manda, con un solo botón según el caso.
- **Mis pagos:** todos los meses en ventanas, lo enviado y los recibos.
- **Arreglos:** abiertos y terminados; pedir uno nuevo.
- **Contrato:** leerlo, fotos, paz y salvo e irse, cada cosa en su pantalla.

**Entrada y asistente:** una sola pantalla para entrar, el código del correo en seis casillas y el asistente con el aviso de emergencia que manda el servidor.

**Sugerir precio** (`/inmueble/[id]/unidad/[unidadId]/precio`): da la cifra, por qué y el tope legal; guarda solo el precio y solo si la persona lo confirma. Sin datos suficientes, sin tope, con demasiadas peticiones o con error, lo dice y no inventa una cifra.

### Las 92 pantallas de la maqueta
| N.º | Dónde está |
|---|---|
| 1 | `/` |
| 2 | `/login-arrendador`, `/login-inquilino` (la misma pantalla) |
| 3, 4 | `/registro-arrendador`, `/verifica-correo` |
| 5, 6 | `/recuperar-contrasena`, `/restablecer-contrasena` |
| 7, 8 | `/activar`, `/activar/[codigo]` |
| 9, 10 | `/panel` |
| 11, 88 | `/alertas-arrendador`, `/alertas` |
| 12, 87 | `/asistente-arrendador`, `/asistente` |
| 13 | `/cobrar?contratoId=` |
| 14 | `/pagos-arrendador` |
| 15–19 | `/pago/[id]`: 16 es el visor; 17 y 19, hojas |
| 20 | `/pagos-no-aprobados` |
| 21 | `/pago/[id]/recibo` |
| 22 | `/ingresos` |
| 23, 24 | `/inmuebles`, `/inmueble/[id]` |
| 25, 26 | `/inmueble/[id]/unidad/[unidadId]` |
| 27 | `/inmueble/[id]/unidad/[unidadId]/precio` |
| 28–31 | `/inmueble/nuevo`, `/inmueble/[id]/editar`, `…/unidad/nueva`, `…/unidad/[unidadId]/editar` |
| 32–34 | `/mantenimiento`, `/mantenimiento/[id]`, `/mantenimiento/terminados` |
| 35, 36 | `/mas-arrendador`, `/perfil` |
| 37 | `/contratos-arrendador` |
| 38, 52, 53 | `/contrato/[id]`, según su estado |
| 39–43 | `/contrato/[id]/…`: `documentos`, `estado-cuenta`, `inventario`, `paz-y-salvo`, `acceso` |
| 44 | Hoja en `/contrato/[id]` |
| 45–50 | `incremento`, `prorroga`, `corregir` y `corregir-inquilino`, `terminacion`, `aviso` |
| 51 | El resultado de cada trámite, en su misma ruta |
| 54–64 | `/contrato/nuevo`: ocho pasos; 56, 58 y 61 son hojas |
| 65 | `/contrato/[id]/creado` |
| 66, 67 | Salir y retomar, en `/contrato/nuevo` |
| 68, 69 | `/mi-panel`, `/como-pagar` |
| 70–72 | `/reportar-pago` |
| 73, 75 | `/enviado/[id]`, `/enviados` |
| 74, 76 | `/pagos`, `/mi-contrato/[id]/recibo` |
| 77–79 | `/mi-contrato/[id]`, `leer`, `fotos` (y `paz-y-salvo`) |
| 80–83 | `irme`, `aviso`, `terminacion` y su resultado |
| 84–86 | `/solicitudes`, `/nueva-solicitud`, `/solicitud/[id]` |
| 89–92 | `/mas`, `/mi-perfil`, `/mis-contratos`, `/agregar-contrato` |

**Enlaces viejos:** `/cobrar` sin contrato lleva a Pagos. `/mi-contrato/[id]/estado-cuenta` y `/recibos` llevan a Mis pagos de ese contrato, y `/recibos?pagoId=`, al recibo.

## 3. Inventario: dónde quedó cada función

Son 135 y ninguna se perdió. A-34 y las coincidencias de A-33 se anotaron de más: `main` nunca las mostró al arrendador y el servidor no se las da.

**Arrendador**

| Cód. | Función | Dónde quedó |
|---|---|---|
| A-01 | Pestañas Inicio, Inmuebles, Contratos, Pagos y Cuenta | Barra inferior; orden nuevo: Inicio, Inmuebles, Pagos, Contratos, Cuenta |
| A-02 | Insignia en Pagos con los comprobantes por revisar (sin número si es 0 o si no cargó) | Igual, en la pestaña Pagos |
| A-03 | Saludo, mes, recibido sobre esperado, por revisar y sin reportar (barra de tres tramos) | Inicio: lo recibido del mes con su barra de tres tramos y su leyenda |
| A-04 | Campana de avisos con número → `/alertas-arrendador` | Píldora «Avisos» de Inicio, con punto si hay sin leer. El número está dentro de Avisos |
| A-05 | «Ingresos del año» → `/ingresos` | Pagos → «Lo que has recibido» |
| A-06 | Por hacer: comprobantes (con miniaturas) → `/pagos-arrendador` | Inicio → «Hoy te toca» → Pagos. Con la foto del lugar, no la miniatura del comprobante |
| A-07 | Por hacer: cobrar, con contratos y total → `/cobrar` | Inicio → «Hoy te toca»: con uno, su mensaje; con varios, Pagos. Lo que deben está en Pagos |
| A-08 | Por hacer: arreglos abiertos y urgentes → `/mantenimiento` | Inicio → «Hoy te toca» → Arreglos |
| A-09 | Por hacer: terminaciones, incrementos y contratos por vencer → el contrato si es uno, la lista si son varios | Inicio → «Hoy te toca», mismos destinos |
| A-10 | «Nada pendiente por hoy» | Inicio, mismo texto |
| A-11 | Preguntar al asistente (solo con la IA activa) | Inicio → «Pregúntale al asistente» |
| A-12 | Tus inmuebles: foto, ocupación, ver uno, ver todos, agregar el primero | Pestaña Inmuebles. La cuenta nueva ve en Inicio «Tres pasos y listo» |
| A-13 | Grupos Hoy, Ayer, Esta semana y Antes, con sin leer | Avisos: Hoy, Esta semana (dice «Ayer») y Antes; filtro Sin leer / Todos |
| A-14 | Tocar marca leída y lleva a su destino; las que no tienen destino solo se marcan | Igual |
| A-15 | Marcar todas como leídas | Avisos → «Marcar leídos» |
| A-16 | Cargar más; vacíos «Estás al día» y «No tienes alertas» | Igual |
| A-17 | Cola de comprobantes por revisar → `/pago/[id]` | Pagos → «Te toca revisar» |
| A-18 | Por inquilino: estado y últimos 6 meses de cada contrato activo → estado de cuenta | Pagos → «Mes a mes», con ventanas |
| A-19 | Más de 12 contratos activos: «y N más · Ver en Contratos» | Pagos → «Mes a mes»: misma cuenta de 12; quien debe siempre se ve |
| A-20 | Rechazados: quién, mes, valor, motivo, mensaje y qué pasó después → `/pago/[id]` | Pagos → «Pagos que no aprobaste» (`/pagos-no-aprobados`) |
| A-21 | Tres vacíos: sin comprobantes, sin contratos activos, sin rechazados | Cada sección tiene su vacío: Pagos y no aprobados |
| A-22 | Total vencido y contratos con saldo vencido, en el orden del servidor | Pagos: total en la cabecera y las personas en el orden del servidor |
| A-23 | Meses vencidos y parciales, días de mora y deuda de cada contrato | Pagos → «Mes a mes», y el mensaje de cada persona en `/cobrar?contratoId=` |
| A-24 | Escribir por WhatsApp con `useRecordatorio`: horario, una vez al día, número válido | `/cobrar?contratoId=`, con el mismo `useRecordatorio` |
| A-25 | Llamar | `/cobrar?contratoId=`, contrato y unidad |
| A-26 | Ver pagos de esa persona | `/cobrar?contratoId=` y Pagos → esa persona |
| A-27 | Al volver de WhatsApp: «Abierto» y se señala quién sigue | `/cobrar?contratoId=`: «Abierto» y «Seguir con…» |
| A-28 | Aviso fuera de horario y nota sobre los recordatorios | `/cobrar?contratoId=` |
| A-29 | Más de 50 morosos: «Se muestran los N que más deben» | Pagos → «Mes a mes» |
| A-30 | Vacío «Nadie tiene saldo vencido» | Pagos: «Nadie te debe» |
| A-31 | Comprobante en foto o PDF: ampliar, abrir, renovar la dirección vencida | `/pago/[id]`: ver grande, abrir, descargar; pide la dirección de nuevo si vence |
| A-32 | Valor reportado frente a lo que falta: coincide, falta, sobra, sin datos del período | `/pago/[id]`, aviso del valor |
| A-33 | Coincidencias y datos leídos (referencia, llave, fecha), datos legibles | `/pago/[id]`: referencia y fecha. Las coincidencias y lo leído nunca se mostraron al arrendador: son del inquilino (I-10) |
| A-34 | Posible duplicado y otras advertencias del servidor | No existía: ni `main` ni el servidor dan duplicados al arrendador. El inventario lo anotó de más |
| A-35 | Aprobar con hoja de confirmación | `/pago/[id]`, hoja de aprobar |
| A-36 | Rechazar con motivo obligatorio y mensaje opcional | `/pago/[id]`, hoja «Contestar que no llegó» |
| A-37 | «Comprobante N de M» y Siguiente | `/pago/[id]` |
| A-38 | Resultado: aprobado (sello y recibo) o rechazado (cómo queda el mes) | `/pago/[id]`: el título del resultado reemplaza al sello |
| A-39 | Pago ya resuelto, solo lectura; 404 | Igual |
| A-40 | Total del año y variación del servidor; sin año anterior lo dice | Ingresos: cifra grande y comparación en palabras |
| A-41 | 3 meses, 6 meses y el año | Ingresos, barra de opciones |
| A-42 | Gráfica: tocar un mes muestra su detalle (en revisión, sin reportar y esperado en el mes en curso) | Ingresos: tocar o arrastrar |
| A-43 | Lista por meses, también cuando cruza de año | Ingresos → «Ver como lista» |
| A-44 | Ingresos por inmueble y «Ver todos» | Ingresos → «Por inmueble», que ahora además filtra |
| A-45 | Aclaración: pagos aprobados, según la fecha que reporta el inquilino; fecha de corte | Ingresos, al pie |
| A-46 | Lista con foto o dibujo, resumen, filtros y leyenda; agregar inmueble | Inmuebles: tarjetas con etiquetas de palabras; filtros desde 4 inmuebles |
| A-47 | Detalle: portada con ampliar, cambiar y quitar foto (con confirmación) | Ampliar en el detalle; cambiar y quitar en Editar |
| A-48 | Ciudad, estrato, matrícula, número de unidades | Ciudad y unidades en el detalle; estrato y matrícula en Editar |
| A-49 | Unidades con su estado: ver la unidad, ver pagos, ver contrato | `/inmueble/[id]`, cuadrícula → la unidad, y de ahí pagos y contrato |
| A-50 | Agregar unidad; nuevo contrato desde el inmueble; ir a arreglos | `/inmueble/[id]` |
| A-51 | Editar y eliminar inmueble (con confirmación y errores del servidor) | `/inmueble/[id]/editar` |
| A-52 | `/inmueble/nuevo` y `/editar`: dirección, ciudad, uso, estrato (y quitarlo), matrícula, avalúo y año, foto de portada | Mismos campos |
| A-53 | Unidad ocupada: inquilino, llamar, escribir, contrato, pagos con ventanas, arreglos, fotos de entrega | `/inmueble/[id]/unidad/[unidadId]` |
| A-54 | Unidad libre: canon base, datos y «Crear contrato» | La misma ruta, unidad libre; además «Sugerir precio» |
| A-55 | Reintentar por separado arreglos, estado de cuenta e inventario | Igual, cada parte por separado |
| A-56 | `nueva` y `editar`: nombre, tipo, área, habitaciones, baños, ocupantes, mascotas, canon base, foto; aviso si falta el avalúo | Mismos campos |
| A-57 | Duplicar unidad y eliminar unidad | Editar la unidad: «Copiar a otra unidad igual» y eliminar |
| A-58 | Lista por estado (abiertos, en proceso, resueltos) y filtro por unidad; quitar filtros; vacíos por estado | Arreglos: «Primero este», sin empezar y en arreglo; terminados en `/mantenimiento/terminados`; filtros en una hoja |
| A-59 | Detalle: descripción, urgencia, quién y dónde, foto o video, ampliar y abrir | `/mantenimiento/[id]` |
| A-60 | Cambiar el estado según lo que permite el servidor; llamar al inquilino; 404 | `/mantenimiento/[id]` |
| A-61 | Identidad, llave Bre-B o «Agrega tu llave Bre-B», Mi perfil, cerrar sesión, versión | Pestaña Cuenta |
| A-62 | Accesos a Arreglos, Ingresos, Avisos y Asistente | Arreglos, Avisos y Asistente en Inicio; Ingresos en Pagos (LEEME §5) |
| A-63 | Perfil: nombre, documento, teléfono, llave Bre-B, foto de la cédula o NIT; validaciones | `/perfil` |
| A-64 | Activos, por empezar y terminados; buscador | Contratos: tres grupos, sin pestañas; buscador |
| A-65 | Continuar el borrador guardado; nuevo contrato | Contratos: «Tienes uno a medias» y Nuevo contrato |
| A-66 | Estado, plazo con avance y días, canon, día de pago, próximos pagos | `/contrato/[id]`: canon, hasta qué día y avance. Los próximos pagos se ven en «Pagos y recibos» |
| A-67 | Partes: datos del inquilino, llamar, recordatorio de cobro | Datos en «El contrato»; llamar y escribir en el detalle (si debe, «Escribir» abre Cobrar) |
| A-68 | Garantías y condiciones particulares (ver y ocultar), depósito, forma y datos de recaudo | «El contrato» (`documentos`), en papel |
| A-69 | Incrementos de IPC aplicados | «El contrato», en papel |
| A-70 | Accesos a pagos, documentos, inventario y código de acceso | `/contrato/[id]`, una fila para cada uno |
| A-71 | Cambiar o terminar: solo lo que el servidor permite, separado en cambios y efecto legal | `/contrato/[id]` → hoja «Cambiar o terminar» |
| A-72 | Cancelar un contrato programado (con confirmación) | En la misma hoja |
| A-73 | Avisos vigentes: confirmar terminación, cancelar la solicitud propia, cancelar el aviso propio | `/contrato/[id]`, arriba |
| A-74 | `estado-cuenta`: frase, condiciones, un renglón por mes con su detalle, recibos en papel | `/contrato/[id]/estado-cuenta`: edificio con una ventana por mes |
| A-75 | Recibo: descargar, compartir, verificar y copiar huella | `/pago/[id]/recibo` |
| A-76 | `documentos`: lista con versiones, abrir PDF, generar los que faltan | `/contrato/[id]/documentos` |
| A-77 | Paz y salvo: lista, descargar, verificar, anulado, emitir con aviso, motivo si no procede, ir a revisar pagos | `/contrato/[id]/paz-y-salvo` |
| A-78 | `inventario`: entrega o devolución, zonas, agregar, cola de subida con quitar y reintentar | `/contrato/[id]/inventario` |
| A-79 | `acceso`: código, copiar, WhatsApp, QR, vencimiento, regenerar | `/contrato/[id]/acceso` |
| A-80 | `incremento`: porcentaje, resultado, tope legal con confirmación | Misma ruta |
| A-81 | `prorroga`: meses y nueva fecha | Misma ruta |
| A-82 | `corregir`: fechas, pago, garantía y condiciones, tope legal | Misma ruta |
| A-83 | `corregir-inquilino`: nombre, documento, teléfono | Misma ruta |
| A-84 | `terminacion` (solicitar o confirmar) y `aviso` de no renovación, con «Entiendo lo que esto significa» | Mismas rutas |
| A-85 | Resultado de cada acción; «Verificar» cuando no se sabe; acción no disponible | `ResultadoAccion`; «Verificar» y «no disponible» iguales |
| A-86 | Escoger unidad libre; escribirlo en una frase (asistente) | Paso 1, Qué |
| A-87 | Inquilino conocido o nuevo: nombre, cédula, celular, correo | Paso 2, Quién |
| A-88 | Canon, usar el canon base, tope legal con confirmación | Paso 3, Cuánto |
| A-89 | Fechas, día de pago y primer cobro que dice el servidor | Paso 4, Fechas |
| A-90 | Forma de pago, llave del perfil u otra cuenta | Paso 5, Cómo paga |
| A-91 | Garantías, depósito donde se permite y condiciones particulares | Pasos 6 y 7, Respaldo y Reglas; el depósito en el 3 |
| A-92 | Revisar y cambiar cada dato; crear | Paso 8, Leer y crear |
| A-93 | Borrador cifrado: guardar y salir, salir sin guardar, retomar, empezar de cero | Igual; «Guardar y seguir después» del paso 2 al 8. Abre los borradores de seis pasos |
| A-94 | Errores del servidor llevan a su paso; verificar si se creó; cédula faltante → Mi perfil | Igual |
| A-95 | Creado: código de acceso, ver contrato, hacer inventario, ir a contratos | `/contrato/[id]/creado` |

**Inquilino**

| Cód. | Función | Dónde quedó |
|---|---|---|
| I-01 | Pestañas Inicio, Mis pagos, Arreglos y Cuenta | Barra inferior |
| I-02 | `mi-panel`: el mes que manda (debe, por pagar, en revisión, no aprobado, pagado) con su acción | Inicio, un caso por estado |
| I-03 | Avisos sin leer | Píldora «Avisos» de Inicio |
| I-04 | Varios contratos: cambiar de contrato → `mis-contratos` | Inicio y Mis pagos → Mis contratos |
| I-05 | Cómo pagar: llave, datos y referencia para copiar | `/como-pagar` |
| I-06 | Lo enviado en revisión y reemplazar el comprobante | `/enviado/[id]` y Mis pagos |
| I-07 | Cuaderno de pagos resumido → Mis pagos | Pestaña Mis pagos: ya no se repite en Inicio |
| I-08 | Sin contratos: agregar con código | Inicio |
| I-09 | `reportar-pago`: mes, foto, cámara, galería o PDF, ver y cambiar | `/reportar-pago`, paso 1 |
| I-10 | Lectura con IA si está activa y permitida; volver a leer; escribir a mano | `/reportar-pago`: lectura, «Prefiero escribirlos yo» y «Volver a leer la foto» |
| I-11 | Monto y fecha; posible duplicado; enviar; resultado | `/reportar-pago`. Reenviar no duplica el pago (misma clave) |
| I-12 | `pagos`: cifras, meses, lo enviado con motivos, recibo | Mis pagos, `/enviados` y el recibo |
| I-13 | `mi-contrato/[id]/estado-cuenta`: períodos y reportar el que falta | Mis pagos; el enlace viejo redirige |
| I-14 | `mi-contrato/[id]/recibos`: lista y hoja del recibo (descargar, verificar, huella) | Mis pagos y `/mi-contrato/[id]/recibo`; el enlace viejo redirige |
| I-15 | `mi-contrato/[id]`: vigencia, canon, partes, garantías, IPC, llamar, copiar datos de recaudo | `/mi-contrato/[id]` y `/leer`; los datos de pago en `/como-pagar` |
| I-16 | Documentos, fotos de entrega y paz y salvo | `/mi-contrato/[id]/leer`, `/fotos` y `/paz-y-salvo` |
| I-17 | Dar y cancelar aviso de no renovación | `/mi-contrato/[id]/irme` → `aviso`; cancelar en `/mi-contrato/[id]` |
| I-18 | Solicitar, confirmar y cancelar terminación | `irme` → `terminacion`; cancelar en `/mi-contrato/[id]` |
| I-19 | `solicitudes`: abiertas y resueltas; `solicitud/[id]` con adjunto | Pestaña Arreglos y `/solicitud/[id]` |
| I-20 | `nueva-solicitud`: contrato, descripción, urgencia, foto o video, cancelar envío, preparada por el asistente | `/nueva-solicitud` |
| I-21 | `alertas`: igual que A-13 a A-16 | `/alertas`, la misma pieza |
| I-22 | `mas`: identidad, asistente, perfil, contratos, permiso de leer comprobantes con IA, cerrar sesión, versión | Pestaña Cuenta; el asistente en Inicio |
| I-23 | `mi-perfil`: nombre, cédula, teléfono, correo (lectura) y foto de la cédula | `/mi-perfil` |
| I-24 | `mis-contratos`: activos y cerrados | `/mis-contratos` |
| I-25 | `agregar-contrato`: código, pegar, resultado | `/agregar-contrato` |

**Entrada**

| Cód. | Función | Dónde quedó |
|---|---|---|
| E-01 | Bienvenida: soy arrendador, soy inquilino, ya tengo cuenta; Diagnóstico y Galería | Bienvenida; Diagnóstico y Galería solo con `__DEV__` |
| E-02 | Entrar por rol: correo, contraseña visible u oculta, olvidé, correo sin verificar | Entrar: una pantalla con el rol a la vista |
| E-03 | Registro del arrendador | `/registro-arrendador` |
| E-04 | Verificar el correo con código; reenviar con cuenta regresiva | `/verifica-correo` |
| E-05 | Recuperar y restablecer la contraseña | `/recuperar-contrasena` y `/restablecer-contrasena` |
| E-06 | `activar` y `activar/[codigo]`: vista previa del contrato, crear cuenta o entrar y vincular | `/activar` y el enlace con código |
| E-07 | Sesión vencida, «Conectando con el servidor…» y ruta no encontrada | Aviso en Entrar y Bienvenida; `PantallaConectando`; `+not-found` |

**Asistente (los dos roles)**

| Cód. | Función | Dónde quedó |
|---|---|---|
| S-01 | Conversación, sugerencias por rol, nueva conversación, ver todo o menos | «Empezar de nuevo», sugerencias y Ver todo / Ver menos |
| S-02 | Tarjetas de datos, acciones que abren pantallas y documentos | Tarjetas de la respuesta |
| S-03 | Fuentes legales | Fuentes legales |
| S-04 | Emergencia: llamar al 123 y al 164 | Aviso de emergencia; ahora manda el campo `emergencia` |
| S-05 | Borrador de contrato: revisar, guardar, reemplazar o conservar el guardado | Hoja del borrador en el chat |
| S-06 | Borrador de cobros: escribir a cada quien, ver en Cobrar | Hoja del borrador; «Ver todos en Pagos» |
| S-07 | Borrador de arreglo: elegir unidad y revisar la solicitud | Hoja del borrador |
| S-08 | Reintento con cuenta regresiva y errores por código | Igual |

## 4. Errores de la v5 (LEEME §9)

| Pantalla | Error | Cómo quedó |
|---|---|---|
| Pagos, Arreglos | Palabras partidas en los selectores | Pagos ya no tiene selector y el de Arreglos está en la hoja de filtros. Si las opciones no caben en la barra, pasan a botones sueltos |
| Ingresos | Moneda pegada, meses cortados, porcentajes absurdos | Dinero `$1.250.000`; iniciales con doce meses y nombre corto con menos; por encima de 200 %, la diferencia en pesos |
| Inicio, Revisar, Mis pagos | `$` y cifra en líneas distintas | `Monto` va en una línea y se achica si no cabe |
| Contrato | Días repetidos; «Próximos pagos» con vencidos | El plazo se dice una vez; esa lista ya no existe |
| Nueva solicitud | Dos círculos por urgencia | Tres opciones, sin círculos |
| Arreglos | La sangría cambia sin foto | Sin foto va un dibujo del mismo tamaño |
| Cuenta del inquilino | Interruptor fuera de la paleta | Interruptor propio, verde v6 |
| Inicio del inquilino | Campana casi invisible | Píldora «Avisos», con punto si hay sin leer |
| Bienvenida | «Diagnóstico» y «Galería» a la vista | Solo con `__DEV__`, también si se abre la ruta |
| Transiciones | Pantalla vacía antes del esqueleto | Fondo blanco y esqueleto desde el primer cuadro. **Falta verlo en el teléfono** |
| Alertas | Avisos iguales sin agrupar | Por día, con el dibujo de su tema, el día y la hora |

## 5. Diferencias con la maqueta

**Porque el servidor no da el dato**
- Ingresos: 3 y 6 meses no se comparan con el año anterior; el año se compara «a esta fecha» y no completo.
- Arreglos: sin título, categoría ni fecha de terminado. El título es lo primero que contaron y el dibujo sale de palabras clave.
- Inmueble: se pregunta el uso (Vivienda o Comercio) y no el tipo.
- Pagos de una persona: solo meses hasta hoy y sin descargar todos los comprobantes juntos.
- Cuenta nueva del inquilino: solo unidad y dirección.
- Sugerir precio: solo se dibujan los arriendos que la persona escribió.

**Para no perder una función**
- Avisos conserva Sin leer / Todos. El detalle del contrato agrega «Pagos y recibos».
- El recibo del inquilino conserva comprobar y copiar huella. El comprobante se puede enviar de tres formas: cámara, foto o PDF.
- Habitaciones y baños siguen siendo un número exacto (la maqueta usa «5+»).
- Nuevo contrato conserva 36 meses, cualquier día de pago, otra fecha final y «Escribirlo con mis palabras».
- Entrar y Registro agregan «Ya tengo cuenta»; Restablecer conserva el correo, porque la API lo pide.

**Por claridad o seguridad**
- «Hola, Marta»: no se supone el género de nadie.
- No aprobar un pago y «Cambiar o terminar» son hojas y no pantallas: no se pierde lo escrito.
- «Entiendo lo que esto significa» se conserva también al subir y al alargar.
- Subarrendar es un aviso y no un interruptor: las plantillas ya lo prohíben sin permiso escrito. En vivienda se ofrece «Tú pagas los servicios», porque la plantilla ya dice que los paga quien arrienda.
- El promedio de Ingresos no cuenta el mes en curso, que lo bajaría.
- El depósito va en Cuánto, junto a la otra cifra.
- Con letra grande hay menos cosas por fila.

## 6. Verificación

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

A 360 dp se midieron además los 1.162 estados que abren las pruebas, con un medidor propio que no queda en el repositorio. Ninguno tiene dos botones principales a la vez. Con letra normal no quedan palabras partidas ni textos cortados. Al 130 % solo se parten códigos de «Detalle técnico», direcciones web y correos largos.

## 7. Pruebas modificadas

Cambian textos y estructura; las comprobaciones de comportamiento se conservan o se mudan con su pantalla.

### F0
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/portalAcciones.test.tsx`, `src/__tests__/portalInquilino.test.tsx`, `src/mantenimiento/__tests__/mantenimiento.test.ts` | La unidad de prueba lleva `nombre` y `tipo` | El servidor ahora los entrega en el contrato del inquilino y los tipos los exigen |

### F1
| Archivo | Cambio | Motivo |
|---|---|---|
| 39 archivos de prueba con montos | `$ N` → `$N` | El dinero va sin espacio (LEEME §2) |
| `src/cobro/__tests__/whatsapp.test.ts` | `%24%201.000` → `%241.000` | Lo mismo, en el enlace codificado |
| `src/__tests__/pantallas.test.tsx` | La única letra permitida es Figtree | Cambio de letra |
| `v5/__tests__/textosYFilas`, `controles`, `estadosDeBorde`; `v2/__tests__/ventanaV5`; `__tests__/CampoFormulario` | Colores y medidas de la v6 (botón 64, campo 58, etiqueta 17, ceja 15); el vacío ya no lleva ventana punteada | Solo aspecto; se conserva lo que mide comportamiento |
| `v5/__tests__/barraInferior` → `v6/__tests__/barraInferior`; bloque de la barra de `componentesV2` | Se muda con la pieza; raya en lugar de píldora ámbar; orden nuevo | La barra es de la v6 |
| `navegacionArrendador`, `panelArrendador` | Orden de las pestañas | Pagos va antes que Contratos |
| `v5/__tests__/galeriaV5` → `v6/__tests__/galeriaV6`; `apkDemo`, `accesoRediseno` | Galería v6; se quitó la comprobación del color ámbar de «Ver mi contrato» | Galería nueva; el botón principal es de tinta |

### F2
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

### F3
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

### F4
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

### F5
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

### F6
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

### F7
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

### F8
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

## 8. Borrado

**Dependencias:** salen `@expo-google-fonts/manrope`, `bricolage-grotesque` e `ibm-plex-mono`; entra `@expo-google-fonts/figtree`, que pide el encargo. `app.json` ya no bloquea `VIBRATE`.

**Archivos**
- `src/componentes/v2/` y `src/componentes/v5/` completas, `avatar/`, `iconos/` y `asistente/`. Lo que seguía en uso se mudó a `v6/`.
- `Boton`, `BotonIcono`, `BarraInferiorTexto`, `CampoCodigoSeisDigitos`, `ChipEstado`, `ControlSegmentado`, `EsqueletoCarga`, `Indicador`, `Marca`, `Texto`, `estados.ts`.
- `contratos/FilaAccionContrato`; `pagos/{ReferenciaPago,LlaveArrendador,ComprobantePago}`.
- `assets/bienvenida/` y la galería v5.

Las funciones borradas están en «Borrado» de cada fase, en `RV6-progreso.md`.

## 9. Decisiones, dudas y peticiones

**Seguridad.** En `main`, el correo viajaba en la dirección de las pantallas de entrada, y el código del contrato en la de Entrar. Ahora pasan por memoria y se borran al usarse. No hay claves, direcciones firmadas ni datos personales en registros, rutas o disco, con estas excepciones que ya existían:
- El enlace `rentcheck://activar/<código>` lleva el código: es el que recibe el inquilino.
- «Guardar borrador» guarda el contrato a medias en `expo-secure-store`, cifrado por el teléfono.
- La sesión guarda ahí mismo el token, el nombre y el correo de quien entró. Se borra al cerrar sesión.

**Dudas para Jesús**
1. Los errores del formulario de unidad dicen «canon base», como pide el encargo, pero el campo se llama «Arriendo que pides». ¿Se cambian?
2. «Pagos que no aprobaste» no lleva contador, para no pedir esa lista en cada visita a Pagos. ¿Hace falta?

**Peticiones al backend** (ninguna bloquea)
1. Total del año anterior para 3 y 6 meses en Ingresos.
2. En arreglos: título o categoría, y la fecha de cada cambio de estado.
3. Cantidad de pagos rechazados en el panel.
4. Arrendador y canon en la vista previa del código del inquilino.

## 10. Recorrido para el teléfono

Primero con la letra normal; después, con la letra del teléfono en grande, repite los pasos marcados con (G).

**Arrendador**
1. Cierra sesión. En la bienvenida toca «Ya tengo cuenta» y entra. (G)
2. En Inicio, revisa lo recibido y toca lo primero de «Hoy te toca». (G)
3. Pagos → un pago por revisar: amplía la foto, ciérrala y apruébalo. Debe vibrar una vez. Abre el recibo y envíalo.
4. Pagos → alguien que debe → «Escribir». Vuelve de WhatsApp: debe decir «Abierto». Toca «Seguir con…».
5. Pagos → «Lo que has recibido». Arrastra el dedo por la gráfica, toca un inmueble y luego «Ver como lista». (G)
6. Inmuebles → uno con varias unidades → una libre → «Sugerir precio». Prueba sin datos y con un arriendo parecido; usa la cifra y confirma.
7. Edita un inmueble: cambia la foto y quítala. Mira cómo se ve sin foto.
8. Contratos → Nuevo contrato. Llega al paso 4, toca «Guardar y seguir después», cierra la app y retómalo. Termínalo. (G)
9. En ese contrato, envía el código y agrega una foto de entrega.
10. En un contrato activo: «El contrato», el PDF, «Cambiar o terminar» y Subir hasta ver la cifra nueva, sin confirmar.
11. Corrige un dato de un contrato sin vincular: debe leerse «Se generó una versión nueva…».
12. Arreglos: abre uno y cambia su estado. Mira los terminados.
13. Asistente: pide un borrador de cobro y ábrelo. No se debe enviar nada solo.

**Inquilino**
1. Con el código del paso 9, crea la cuenta y verifica el correo pegando los seis números. (G)
2. En Inicio toca «Pagar» y el mes; copia la llave y la referencia.
3. «Ya pagué» → foto → revisa lo leído → envía. Prueba también «Prefiero escribirlos yo».
4. Mis pagos: toca un mes pagado y uno que falta; abre un recibo. (G)
5. Arreglos → pide uno con foto. En Gas debe salir el aviso de emergencia.
6. Contrato → léelo, mira las fotos y entra a «Me quiero ir» sin confirmar.
7. Cuenta → cambia el permiso de leer comprobantes con IA y cierra sesión.

**Los dos**
1. Modo avión: abre Inicio y Pagos. Deben verse los datos guardados y el aviso de sin conexión.
2. Activa «Quitar animaciones» y abre Ingresos y una hoja: sin crecimiento ni deslizamiento.
3. Con el servidor dormido, abre la app: «Conectando con el servidor…».

## 11. Lo que no se pudo comprobar sin teléfono

- Cómo se ve todo desde F3 y si coincide con la maqueta a simple vista.
- Vibración, cámara, galería, PDF, menú de compartir, WhatsApp, llamadas, pegado y autorrelleno del código.
- El teclado sobre los formularios y el gesto de volver.
- Arrastrar en la gráfica y la fluidez con listas largas.
- El cambio entre pantallas y el esqueleto en una red lenta.
- El lector de pantalla: se probaron etiquetas y estados, no el recorrido hablado.
- El servidor real desde la v6: las pruebas usan respuestas simuladas.
