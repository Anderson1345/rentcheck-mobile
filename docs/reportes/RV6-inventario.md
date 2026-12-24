# RV6 — Inventario de lo que hace la app hoy

Tomado de `main` = b445cec antes de tocar pantallas. Cada función lleva un código; «Dónde quedó» se llenó en F8, comprobado contra el código.
Estados comunes a toda pantalla con datos (**EC**): esqueleto de carga, error con «Reintentar», datos guardados con
aviso de sin conexión, refresco al arrastrar y al volver, y vacío con texto. «404» = mensaje de no encontrado con volver.

## 1. Arrendador

### Barra inferior
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-01 | Pestañas Inicio, Inmuebles, Contratos, Pagos y Cuenta | Barra inferior; orden nuevo: Inicio, Inmuebles, Pagos, Contratos, Cuenta |
| A-02 | Insignia en Pagos con los comprobantes por revisar (sin número si es 0 o si no cargó) | Igual, en la pestaña Pagos |

### `/panel` · Inicio
| Cód. | Función | Dónde quedó |
|---|---|---|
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

### `/alertas-arrendador`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-13 | Grupos Hoy, Ayer, Esta semana y Antes, con sin leer | Avisos: Hoy, Esta semana (dice «Ayer») y Antes; filtro Sin leer / Todos |
| A-14 | Tocar marca leída y lleva a su destino; las que no tienen destino solo se marcan | Igual |
| A-15 | Marcar todas como leídas | Avisos → «Marcar leídos» |
| A-16 | Cargar más; vacíos «Estás al día» y «No tienes alertas» | Igual |

### `/pagos-arrendador`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-17 | Cola de comprobantes por revisar → `/pago/[id]` | Pagos → «Te toca revisar» |
| A-18 | Por inquilino: estado y últimos 6 meses de cada contrato activo → estado de cuenta | Pagos → «Mes a mes», con ventanas |
| A-19 | Más de 12 contratos activos: «y N más · Ver en Contratos» | Pagos → «Mes a mes»: misma cuenta de 12; quien debe siempre se ve |
| A-20 | Rechazados: quién, mes, valor, motivo, mensaje y qué pasó después → `/pago/[id]` | Pagos → «Pagos que no aprobaste» (`/pagos-no-aprobados`) |
| A-21 | Tres vacíos: sin comprobantes, sin contratos activos, sin rechazados | Cada sección tiene su vacío: Pagos y no aprobados |

### `/cobrar`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-22 | Total vencido y contratos con saldo vencido, en el orden del servidor | Pagos: total en la cabecera y las personas en el orden del servidor |
| A-23 | Meses vencidos y parciales, días de mora y deuda de cada contrato | Pagos → «Mes a mes», y el mensaje de cada persona en `/cobrar?contratoId=` |
| A-24 | Escribir por WhatsApp con `useRecordatorio`: horario, una vez al día, número válido | `/cobrar?contratoId=`, con el mismo `useRecordatorio` |
| A-25 | Llamar | `/cobrar?contratoId=`, contrato y unidad |
| A-26 | Ver pagos de esa persona | `/cobrar?contratoId=` y Pagos → esa persona |
| A-27 | Al volver de WhatsApp: «Abierto» y se señala quién sigue | `/cobrar?contratoId=`: «Abierto» y «Seguir con…» |
| A-28 | Aviso fuera de horario y nota sobre los recordatorios | `/cobrar?contratoId=` |
| A-29 | Más de 50 morosos: «Se muestran los N que más deben» | Pagos → «Mes a mes» |
| A-30 | Vacío «Nadie tiene saldo vencido» | Pagos: «Nadie te debe» |

### `/pago/[id]`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-31 | Comprobante en foto o PDF: ampliar, abrir, renovar la dirección vencida | `/pago/[id]`: ver grande, abrir, descargar; pide la dirección de nuevo si vence |
| A-32 | Valor reportado frente a lo que falta: coincide, falta, sobra, sin datos del período | `/pago/[id]`, aviso del valor |
| A-33 | Coincidencias y datos leídos (referencia, llave, fecha), datos legibles | `/pago/[id]`: referencia y fecha. Las coincidencias y lo leído nunca se mostraron al arrendador: son del inquilino (I-10) |
| A-34 | Posible duplicado y otras advertencias del servidor | No existía: ni `main` ni el servidor dan duplicados al arrendador. El inventario lo anotó de más |
| A-35 | Aprobar con hoja de confirmación | `/pago/[id]`, hoja de aprobar |
| A-36 | Rechazar con motivo obligatorio y mensaje opcional | `/pago/[id]`, hoja «Contestar que no llegó» |
| A-37 | «Comprobante N de M» y Siguiente | `/pago/[id]` |
| A-38 | Resultado: aprobado (sello y recibo) o rechazado (cómo queda el mes) | `/pago/[id]`: el título del resultado reemplaza al sello |
| A-39 | Pago ya resuelto, solo lectura; 404 | Igual |

### `/ingresos`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-40 | Total del año y variación del servidor; sin año anterior lo dice | Ingresos: cifra grande y comparación en palabras |
| A-41 | 3 meses, 6 meses y el año | Ingresos, barra de opciones |
| A-42 | Gráfica: tocar un mes muestra su detalle (en revisión, sin reportar y esperado en el mes en curso) | Ingresos: tocar o arrastrar |
| A-43 | Lista por meses, también cuando cruza de año | Ingresos → «Ver como lista» |
| A-44 | Ingresos por inmueble y «Ver todos» | Ingresos → «Por inmueble», que ahora además filtra |
| A-45 | Aclaración: pagos aprobados, según la fecha que reporta el inquilino; fecha de corte | Ingresos, al pie |

### `/inmuebles`, `/inmueble/[id]` y formularios
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-46 | Lista con foto o dibujo, resumen, filtros y leyenda; agregar inmueble | Inmuebles: tarjetas con etiquetas de palabras; filtros desde 4 inmuebles |
| A-47 | Detalle: portada con ampliar, cambiar y quitar foto (con confirmación) | Ampliar en el detalle; cambiar y quitar en Editar |
| A-48 | Ciudad, estrato, matrícula, número de unidades | Ciudad y unidades en el detalle; estrato y matrícula en Editar |
| A-49 | Unidades con su estado: ver la unidad, ver pagos, ver contrato | `/inmueble/[id]`, cuadrícula → la unidad, y de ahí pagos y contrato |
| A-50 | Agregar unidad; nuevo contrato desde el inmueble; ir a arreglos | `/inmueble/[id]` |
| A-51 | Editar y eliminar inmueble (con confirmación y errores del servidor) | `/inmueble/[id]/editar` |
| A-52 | `/inmueble/nuevo` y `/editar`: dirección, ciudad, uso, estrato (y quitarlo), matrícula, avalúo y año, foto de portada | Mismos campos |

### `/inmueble/[id]/unidad/…`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-53 | Unidad ocupada: inquilino, llamar, escribir, contrato, pagos con ventanas, arreglos, fotos de entrega | `/inmueble/[id]/unidad/[unidadId]` |
| A-54 | Unidad libre: canon base, datos y «Crear contrato» | La misma ruta, unidad libre; además «Sugerir precio» |
| A-55 | Reintentar por separado arreglos, estado de cuenta e inventario | Igual, cada parte por separado |
| A-56 | `nueva` y `editar`: nombre, tipo, área, habitaciones, baños, ocupantes, mascotas, canon base, foto; aviso si falta el avalúo | Mismos campos |
| A-57 | Duplicar unidad y eliminar unidad | Editar la unidad: «Copiar a otra unidad igual» y eliminar |

### `/mantenimiento` y `/mantenimiento/[id]`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-58 | Lista por estado (abiertos, en proceso, resueltos) y filtro por unidad; quitar filtros; vacíos por estado | Arreglos: «Primero este», sin empezar y en arreglo; terminados en `/mantenimiento/terminados`; filtros en una hoja |
| A-59 | Detalle: descripción, urgencia, quién y dónde, foto o video, ampliar y abrir | `/mantenimiento/[id]` |
| A-60 | Cambiar el estado según lo que permite el servidor; llamar al inquilino; 404 | `/mantenimiento/[id]` |

### `/mas-arrendador` y `/perfil`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-61 | Identidad, llave Bre-B o «Agrega tu llave Bre-B», Mi perfil, cerrar sesión, versión | Pestaña Cuenta |
| A-62 | Accesos a Arreglos, Ingresos, Avisos y Asistente | Arreglos, Avisos y Asistente en Inicio; Ingresos en Pagos (LEEME §5) |
| A-63 | Perfil: nombre, documento, teléfono, llave Bre-B, foto de la cédula o NIT; validaciones | `/perfil` |

### `/contratos-arrendador`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-64 | Activos, por empezar y terminados; buscador | Contratos: tres grupos, sin pestañas; buscador |
| A-65 | Continuar el borrador guardado; nuevo contrato | Contratos: «Tienes uno a medias» y Nuevo contrato |

### `/contrato/[id]`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-66 | Estado, plazo con avance y días, canon, día de pago, próximos pagos | `/contrato/[id]`: canon, hasta qué día y avance. Los próximos pagos se ven en «Pagos y recibos» |
| A-67 | Partes: datos del inquilino, llamar, recordatorio de cobro | Datos en «El contrato»; llamar y escribir en el detalle (si debe, «Escribir» abre Cobrar) |
| A-68 | Garantías y condiciones particulares (ver y ocultar), depósito, forma y datos de recaudo | «El contrato» (`documentos`), en papel |
| A-69 | Incrementos de IPC aplicados | «El contrato», en papel |
| A-70 | Accesos a pagos, documentos, inventario y código de acceso | `/contrato/[id]`, una fila para cada uno |
| A-71 | Cambiar o terminar: solo lo que el servidor permite, separado en cambios y efecto legal | `/contrato/[id]` → hoja «Cambiar o terminar» |
| A-72 | Cancelar un contrato programado (con confirmación) | En la misma hoja |
| A-73 | Avisos vigentes: confirmar terminación, cancelar la solicitud propia, cancelar el aviso propio | `/contrato/[id]`, arriba |

### Lo que cuelga del contrato
| Cód. | Función | Dónde quedó |
|---|---|---|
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

### `/contrato/nuevo` y `/contrato/[id]/creado`
| Cód. | Función | Dónde quedó |
|---|---|---|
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

## 2. Inquilino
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

## 3. Entrada
| Cód. | Función | Dónde quedó |
|---|---|---|
| E-01 | Bienvenida: soy arrendador, soy inquilino, ya tengo cuenta; Diagnóstico y Galería | Bienvenida; Diagnóstico y Galería solo con `__DEV__` |
| E-02 | Entrar por rol: correo, contraseña visible u oculta, olvidé, correo sin verificar | Entrar: una pantalla con el rol a la vista |
| E-03 | Registro del arrendador | `/registro-arrendador` |
| E-04 | Verificar el correo con código; reenviar con cuenta regresiva | `/verifica-correo` |
| E-05 | Recuperar y restablecer la contraseña | `/recuperar-contrasena` y `/restablecer-contrasena` |
| E-06 | `activar` y `activar/[codigo]`: vista previa del contrato, crear cuenta o entrar y vincular | `/activar` y el enlace con código |
| E-07 | Sesión vencida, «Conectando con el servidor…» y ruta no encontrada | Aviso en Entrar y Bienvenida; `PantallaConectando`; `+not-found` |

## 4. Asistente (los dos roles)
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
