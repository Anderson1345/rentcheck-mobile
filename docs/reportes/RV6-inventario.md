# RV6 — Inventario de lo que hace la app hoy

Tomado de `main` = b445cec antes de tocar pantallas. Cada función lleva un código; en F8 se llena «Dónde quedó».
Estados comunes a toda pantalla con datos (**EC**): esqueleto de carga, error con «Reintentar», datos guardados con
aviso de sin conexión, refresco al arrastrar y al volver, y vacío con texto. «404» = mensaje de no encontrado con volver.

## 1. Arrendador

### Barra inferior
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-01 | Pestañas Inicio, Inmuebles, Contratos, Pagos y Cuenta | |
| A-02 | Insignia en Pagos con los comprobantes por revisar (sin número si es 0 o si no cargó) | |

### `/panel` · Inicio
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-03 | Saludo, mes, recibido sobre esperado, por revisar y sin reportar (barra de tres tramos) | |
| A-04 | Campana de avisos con número → `/alertas-arrendador` | |
| A-05 | «Ingresos del año» → `/ingresos` | |
| A-06 | Por hacer: comprobantes (con miniaturas) → `/pagos-arrendador` | |
| A-07 | Por hacer: cobrar, con contratos y total → `/cobrar` | |
| A-08 | Por hacer: arreglos abiertos y urgentes → `/mantenimiento` | |
| A-09 | Por hacer: terminaciones, incrementos y contratos por vencer → el contrato si es uno, la lista si son varios | |
| A-10 | «Nada pendiente por hoy» | |
| A-11 | Preguntar al asistente (solo con la IA activa) | |
| A-12 | Tus inmuebles: foto, ocupación, ver uno, ver todos, agregar el primero | |

### `/alertas-arrendador`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-13 | Grupos Hoy, Ayer, Esta semana y Antes, con sin leer | |
| A-14 | Tocar marca leída y lleva a su destino; las que no tienen destino solo se marcan | |
| A-15 | Marcar todas como leídas | |
| A-16 | Cargar más; vacíos «Estás al día» y «No tienes alertas» | |

### `/pagos-arrendador`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-17 | Cola de comprobantes por revisar → `/pago/[id]` | |
| A-18 | Por inquilino: estado y últimos 6 meses de cada contrato activo → estado de cuenta | |
| A-19 | Más de 12 contratos activos: «y N más · Ver en Contratos» | |
| A-20 | Rechazados: quién, mes, valor, motivo, mensaje y qué pasó después → `/pago/[id]` | |
| A-21 | Tres vacíos: sin comprobantes, sin contratos activos, sin rechazados | |

### `/cobrar`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-22 | Total vencido y contratos con saldo vencido, en el orden del servidor | |
| A-23 | Meses vencidos y parciales, días de mora y deuda de cada contrato | |
| A-24 | Escribir por WhatsApp con `useRecordatorio`: horario, una vez al día, número válido | |
| A-25 | Llamar | |
| A-26 | Ver pagos de esa persona | |
| A-27 | Al volver de WhatsApp: «Abierto» y se señala quién sigue | |
| A-28 | Aviso fuera de horario y nota sobre los recordatorios | |
| A-29 | Más de 50 morosos: «Se muestran los N que más deben» | |
| A-30 | Vacío «Nadie tiene saldo vencido» | |

### `/pago/[id]`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-31 | Comprobante en foto o PDF: ampliar, abrir, renovar la dirección vencida | |
| A-32 | Valor reportado frente a lo que falta: coincide, falta, sobra, sin datos del período | |
| A-33 | Coincidencias y datos leídos (referencia, llave, fecha), datos legibles | |
| A-34 | Posible duplicado y otras advertencias del servidor | |
| A-35 | Aprobar con hoja de confirmación | |
| A-36 | Rechazar con motivo obligatorio y mensaje opcional | |
| A-37 | «Comprobante N de M» y Siguiente | |
| A-38 | Resultado: aprobado (sello y recibo) o rechazado (cómo queda el mes) | |
| A-39 | Pago ya resuelto, solo lectura; 404 | |

### `/ingresos`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-40 | Total del año y variación del servidor; sin año anterior lo dice | |
| A-41 | 3 meses, 6 meses y el año | |
| A-42 | Gráfica: tocar un mes muestra su detalle (en revisión, sin reportar y esperado en el mes en curso) | |
| A-43 | Lista por meses, también cuando cruza de año | |
| A-44 | Ingresos por inmueble y «Ver todos» | |
| A-45 | Aclaración: pagos aprobados, según la fecha que reporta el inquilino; fecha de corte | |

### `/inmuebles`, `/inmueble/[id]` y formularios
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-46 | Lista con foto o dibujo, resumen, filtros y leyenda; agregar inmueble | |
| A-47 | Detalle: portada con ampliar, cambiar y quitar foto (con confirmación) | |
| A-48 | Ciudad, estrato, matrícula, número de unidades | |
| A-49 | Unidades con su estado: ver la unidad, ver pagos, ver contrato | |
| A-50 | Agregar unidad; nuevo contrato desde el inmueble; ir a arreglos | |
| A-51 | Editar y eliminar inmueble (con confirmación y errores del servidor) | |
| A-52 | `/inmueble/nuevo` y `/editar`: dirección, ciudad, uso, estrato (y quitarlo), matrícula, avalúo y año, foto de portada | |

### `/inmueble/[id]/unidad/…`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-53 | Unidad ocupada: inquilino, llamar, escribir, contrato, pagos con ventanas, arreglos, fotos de entrega | |
| A-54 | Unidad libre: canon base, datos y «Crear contrato» | |
| A-55 | Reintentar por separado arreglos, estado de cuenta e inventario | |
| A-56 | `nueva` y `editar`: nombre, tipo, área, habitaciones, baños, ocupantes, mascotas, canon base, foto; aviso si falta el avalúo | |
| A-57 | Duplicar unidad y eliminar unidad | |

### `/mantenimiento` y `/mantenimiento/[id]`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-58 | Lista por estado (abiertos, en proceso, resueltos) y filtro por unidad; quitar filtros; vacíos por estado | |
| A-59 | Detalle: descripción, urgencia, quién y dónde, foto o video, ampliar y abrir | |
| A-60 | Cambiar el estado según lo que permite el servidor; llamar al inquilino; 404 | |

### `/mas-arrendador` y `/perfil`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-61 | Identidad, llave Bre-B o «Agrega tu llave Bre-B», Mi perfil, cerrar sesión, versión | |
| A-62 | Accesos a Arreglos, Ingresos, Avisos y Asistente | |
| A-63 | Perfil: nombre, documento, teléfono, llave Bre-B, foto de la cédula o NIT; validaciones | |

### `/contratos-arrendador`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-64 | Activos, por empezar y terminados; buscador | |
| A-65 | Continuar el borrador guardado; nuevo contrato | |

### `/contrato/[id]`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-66 | Estado, plazo con avance y días, canon, día de pago, próximos pagos | |
| A-67 | Partes: datos del inquilino, llamar, recordatorio de cobro | |
| A-68 | Garantías y condiciones particulares (ver y ocultar), depósito, forma y datos de recaudo | |
| A-69 | Incrementos de IPC aplicados | |
| A-70 | Accesos a pagos, documentos, inventario y código de acceso | |
| A-71 | Cambiar o terminar: solo lo que el servidor permite, separado en cambios y efecto legal | |
| A-72 | Cancelar un contrato programado (con confirmación) | |
| A-73 | Avisos vigentes: confirmar terminación, cancelar la solicitud propia, cancelar el aviso propio | |

### Lo que cuelga del contrato
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-74 | `estado-cuenta`: frase, condiciones, un renglón por mes con su detalle, recibos en papel | |
| A-75 | Recibo: descargar, compartir, verificar y copiar huella | |
| A-76 | `documentos`: lista con versiones, abrir PDF, generar los que faltan | |
| A-77 | Paz y salvo: lista, descargar, verificar, anulado, emitir con aviso, motivo si no procede, ir a revisar pagos | |
| A-78 | `inventario`: entrega o devolución, zonas, agregar, cola de subida con quitar y reintentar | |
| A-79 | `acceso`: código, copiar, WhatsApp, QR, vencimiento, regenerar | |
| A-80 | `incremento`: porcentaje, resultado, tope legal con confirmación | |
| A-81 | `prorroga`: meses y nueva fecha | |
| A-82 | `corregir`: fechas, pago, garantía y condiciones, tope legal | |
| A-83 | `corregir-inquilino`: nombre, documento, teléfono | |
| A-84 | `terminacion` (solicitar o confirmar) y `aviso` de no renovación, con «Entiendo lo que esto significa» | |
| A-85 | Resultado de cada acción; «Verificar» cuando no se sabe; acción no disponible | |

### `/contrato/nuevo` y `/contrato/[id]/creado`
| Cód. | Función | Dónde quedó |
|---|---|---|
| A-86 | Escoger unidad libre; escribirlo en una frase (asistente) | |
| A-87 | Inquilino conocido o nuevo: nombre, cédula, celular, correo | |
| A-88 | Canon, usar el canon base, tope legal con confirmación | |
| A-89 | Fechas, día de pago y primer cobro que dice el servidor | |
| A-90 | Forma de pago, llave del perfil u otra cuenta | |
| A-91 | Garantías, depósito donde se permite y condiciones particulares | |
| A-92 | Revisar y cambiar cada dato; crear | |
| A-93 | Borrador cifrado: guardar y salir, salir sin guardar, retomar, empezar de cero | |
| A-94 | Errores del servidor llevan a su paso; verificar si se creó; cédula faltante → Mi perfil | |
| A-95 | Creado: código de acceso, ver contrato, hacer inventario, ir a contratos | |

## 2. Inquilino
| Cód. | Función | Dónde quedó |
|---|---|---|
| I-01 | Pestañas Inicio, Mis pagos, Arreglos y Cuenta | |
| I-02 | `mi-panel`: el mes que manda (debe, por pagar, en revisión, no aprobado, pagado) con su acción | |
| I-03 | Avisos sin leer | |
| I-04 | Varios contratos: cambiar de contrato → `mis-contratos` | |
| I-05 | Cómo pagar: llave, datos y referencia para copiar | |
| I-06 | Lo enviado en revisión y reemplazar el comprobante | |
| I-07 | Cuaderno de pagos resumido → Mis pagos | |
| I-08 | Sin contratos: agregar con código | |
| I-09 | `reportar-pago`: mes, foto, cámara, galería o PDF, ver y cambiar | |
| I-10 | Lectura con IA si está activa y permitida; volver a leer; escribir a mano | |
| I-11 | Monto y fecha; posible duplicado; enviar; resultado | |
| I-12 | `pagos`: cifras, meses, lo enviado con motivos, recibo | |
| I-13 | `mi-contrato/[id]/estado-cuenta`: períodos y reportar el que falta | |
| I-14 | `mi-contrato/[id]/recibos`: lista y hoja del recibo (descargar, verificar, huella) | |
| I-15 | `mi-contrato/[id]`: vigencia, canon, partes, garantías, IPC, llamar, copiar datos de recaudo | |
| I-16 | Documentos, fotos de entrega y paz y salvo | |
| I-17 | Dar y cancelar aviso de no renovación | |
| I-18 | Solicitar, confirmar y cancelar terminación | |
| I-19 | `solicitudes`: abiertas y resueltas; `solicitud/[id]` con adjunto | |
| I-20 | `nueva-solicitud`: contrato, descripción, urgencia, foto o video, cancelar envío, preparada por el asistente | |
| I-21 | `alertas`: igual que A-13 a A-16 | |
| I-22 | `mas`: identidad, asistente, perfil, contratos, permiso de leer comprobantes con IA, cerrar sesión, versión | |
| I-23 | `mi-perfil`: nombre, cédula, teléfono, correo (lectura) y foto de la cédula | |
| I-24 | `mis-contratos`: activos y cerrados | |
| I-25 | `agregar-contrato`: código, pegar, resultado | |

## 3. Entrada
| Cód. | Función | Dónde quedó |
|---|---|---|
| E-01 | Bienvenida: soy arrendador, soy inquilino, ya tengo cuenta; Diagnóstico y Galería | |
| E-02 | Entrar por rol: correo, contraseña visible u oculta, olvidé, correo sin verificar | |
| E-03 | Registro del arrendador | |
| E-04 | Verificar el correo con código; reenviar con cuenta regresiva | |
| E-05 | Recuperar y restablecer la contraseña | |
| E-06 | `activar` y `activar/[codigo]`: vista previa del contrato, crear cuenta o entrar y vincular | |
| E-07 | Sesión vencida, «Conectando con el servidor…» y ruta no encontrada | |

## 4. Asistente (los dos roles)
| Cód. | Función | Dónde quedó |
|---|---|---|
| S-01 | Conversación, sugerencias por rol, nueva conversación, ver todo o menos | |
| S-02 | Tarjetas de datos, acciones que abren pantallas y documentos | |
| S-03 | Fuentes legales | |
| S-04 | Emergencia: llamar al 123 y al 164 | |
| S-05 | Borrador de contrato: revisar, guardar, reemplazar o conservar el guardado | |
| S-06 | Borrador de cobros: escribir a cada quien, ver en Cobrar | |
| S-07 | Borrador de arreglo: elegir unidad y revisar la solicitud | |
| S-08 | Reintento con cuenta regresiva y errores por código | |
