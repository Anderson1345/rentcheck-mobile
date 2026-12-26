# EA1-C — Inventario: dónde quedó cada función

Parte de `RV6-inventario.md` (códigos A, I, E y S) y de las rutas que agregó EA1. Comprobado contra el código al cerrar C9.
**Ninguna función falta y ninguna ruta se borró** (se compararon las pantallas de `app/` con las de `6e69ea2`: solo hay nuevas).
«Igual» = en el mismo lugar que dice `RV6-inventario.md` o `EA1.md`. Los estados de carga, error, sin conexión y vacío siguen en todas.

**Atajo para todo lo de abajo:** Inicio → «Busca o pregunta algo» encuentra personas, lugares y acciones, también sin internet.

## 1. Quien arrienda

| Cód. | Función | Dónde quedó |
|---|---|---|
| A-01 | Pestañas | Igual, ahora con figuras y nombre |
| A-02 | Número de pagos por revisar | Igual, en la pestaña Pagos |
| A-03 | Recaudo del mes con su barra de tres tramos | **Pagos → Lo que has recibido** |
| A-04 | Avisos | Igual: píldora «Avisos» de Inicio |
| A-05 | Ingresos | Pagos → «Lo que has recibido» |
| A-06 | Por hacer: pagos por revisar | Inicio: la escena («1 pago por revisar» → «Revisar»); si no es lo primero, `/pendientes`. También Pagos |
| A-07 | Por hacer: cobrar | Inicio: la escena o la puerta **Cobrar** |
| A-08 | Por hacer: arreglos | Inicio: la escena o la puerta **Arreglos** |
| A-09 | Por hacer: terminaciones, subidas y contratos por vencer | Inicio: la escena o la puerta **Contratos**; lo demás en `/pendientes` («Lo que te toca») |
| A-10 | Nada pendiente | Inicio, la escena del día tranquilo |
| A-11 | Asistente | **Inicio → «Busca o pregunta algo»** → lo que no encuentra se lo pregunta (solo con la IA activa) |
| A-12 | Tus inmuebles y agregar el primero | Pestaña Inmuebles. La cuenta nueva ve en Inicio «¿Ya le arriendas a alguien?» |
| A-13 a A-16 | Avisos: grupos, abrir, marcar leídos, cargar más, vacíos | Igual, `/alertas-arrendador` |
| A-17 | Pagos por revisar | Pagos: la ventana de esa persona dice «Por revisar» y lleva a su mes o a su pago; también Inicio y la unidad |
| A-18 | Cada persona y sus meses | Pagos: **una ventana por persona** → sus meses (`/contrato/[id]/estado-cuenta`), también como ventanas |
| A-19 | Muchos contratos | Pagos: quien debe siempre se ve; los demás con «Ver a todos (N)» |
| A-20 | Pagos que no aprobaste | **Pagos → Lo que has recibido → «Pagos que no aprobaste»** |
| A-21 | Vacíos | Cada sección tiene el suyo |
| A-22 | Total que te deben | **Pagos → Lo que has recibido → «Por cobrar»**. Quién debe, en Pagos y en Cobrar |
| A-23 | Meses vencidos y deuda de cada quien | Pagos → esa persona; `/cobrar` y su mensaje |
| A-24, A-25 | Escribir (horario, una vez al día) y llamar | Igual: `/cobrar?contratoId=`, y la unidad |
| A-26 | Ver sus pagos | `/cobrar?contratoId=` → «Ver sus pagos», y Pagos → esa persona |
| A-27, A-28 | «Abierto en WhatsApp», «Seguir con…», aviso de horario | Igual |
| A-29 | Más de 50 que deben | Igual, en Cobrar |
| A-30 | «Nadie te debe» | Igual |
| A-31, A-32 | Comprobante y aviso del valor | Igual, `/pago/[id]` |
| A-33 | Referencia, fecha y demás datos del pago | `/pago/[id]` → **«Ver los datos del pago»** |
| A-34 | Posible duplicado | No existía (ver `RV6-inventario.md`). Al anotar uno repetido sí se pregunta |
| A-35 a A-39 | Aprobar, contestar que no llegó, siguiente, resultado, ya resuelto | Igual, `/pago/[id]` |
| A-40 a A-45 | Ingresos: total, comparación, períodos, gráfica, lista, por inmueble, aclaración | Igual, en «Lo que has recibido» (gráfica y «Ver como lista») |
| A-46 | Lista de inmuebles, filtros, agregar | Inmuebles: la foto o la figura de cada uno; filtros cuando son varios |
| A-47 | Foto de portada: ampliar, cambiar, quitar | Ampliar en el inmueble; cambiar y quitar en Editar |
| A-48 | Ciudad, estrato, matrícula | Editar el inmueble, como respuestas puestas |
| A-49 | Unidades y su estado | El inmueble: una ventana o figura por unidad |
| A-50 | Agregar unidad, nuevo contrato, arreglos | El inmueble: botón y enlaces al final |
| A-51, A-52 | Editar, eliminar y crear inmueble | Igual; al crear se pide solo lo que exige el servidor. Con una sola unidad, editar el inmueble está al final de «El lugar» |
| A-53 | Unidad ocupada | Cuatro puertas: **Pagos, Contrato, Arreglos, El lugar**; llamar y escribir debajo. Fotos de entrega: Contrato |
| A-54 | Unidad libre | La misma ruta: «Hacer el contrato», precio, fotos y datos |
| A-55 | Reintentar cada parte | Igual |
| A-56 | Datos de la unidad | **El lugar → Datos**; la foto, en **El lugar → Fotos** |
| A-57 | Copiar y eliminar unidad | El lugar → Datos, al final |
| A-58 | Arreglos por estado, filtro, terminados | Arreglos, con la figura de cada daño; filtros en su hoja; «Ver los terminados» |
| A-59, A-60 | Un arreglo: ver, cambiar estado, llamar | Igual, `/mantenimiento/[id]` |
| A-61 | Cuenta: identidad, llave, perfil, cerrar sesión, versión | Igual |
| A-62 | Accesos desde Cuenta | Arreglos y Avisos en Inicio; Ingresos en Pagos; asistente en la búsqueda |
| A-63 | Perfil | Igual, `/perfil` |
| A-64 | Contratos: activos, por empezar, terminados y buscar | Contratos: una cara por persona; terminados en **`/contratos-terminados`**; buscar encuentra todos |
| A-65 | Borrador y nuevo contrato | Contratos → «Nuevo contrato»; el borrador, ahí mismo y en la unidad («Seguir con el contrato») |
| A-66 | Plazo, canon, día de pago, próximos pagos | Canon y día: **Contrato → Leer o enviar**. Plazo: ahí y en Cambiar. Próximos pagos: Pagos → esa persona |
| A-67 | Datos y contacto del inquilino | Datos: Leer o enviar. Llamar y escribir: la unidad; en un contrato terminado con deuda, el contrato |
| A-68, A-69 | Garantías, condiciones, depósito, recaudo e incrementos | Contrato → Leer o enviar |
| A-70 | Accesos del contrato | Cuatro puertas: **Leer o enviar, Papeles, Cambiar o terminar, Fotos de entrega** (en uno terminado, Pagos y recibos) |
| A-71, A-72 | Cambiar, terminar o cancelar | **Página propia `/contrato/[id]/cambiar`**, y «¿Cómo termina?» en `/contrato/[id]/como-termina` |
| A-73 | Avisos vigentes: confirmar o cancelar | Arriba en el contrato; cancelar lo propio, en «Cambiar o terminar» |
| A-74 | Pagos y recibos de un contrato | Unidad → **Pagos**, y Pagos → esa persona |
| A-75 | Recibo: enviar o descargar, comprobar, huella | Igual, `/pago/[id]/recibo` |
| A-76 | Documentos | Contrato → Leer o enviar |
| A-77 | Paz y salvo | **Contrato → Papeles → Paz y salvo** |
| A-78 | Fotos de entrega | Contrato → Fotos de entrega |
| A-79 | Código para entrar | **Contrato → Papeles → «Su código para entrar»**; si no ha entrado, también arriba en el contrato |
| A-80, A-81 | Subir el arriendo y alargarlo | Cambiar o terminar; también Inicio → búsqueda → «¿De quién?» |
| A-82, A-83 | Corregir contrato y persona | **Juntos en `/contrato/[id]/corregir`**; `corregir-inquilino` lleva ahí |
| A-84, A-85 | Terminar, no renovar y su resultado | Mismas rutas, desde «¿Cómo termina?» |
| A-86 a A-94 | Contrato nuevo en ocho pasos, borrador y errores | Igual; lo que ya se sabe sale respondido |
| A-95 | Contrato creado | Igual, `/contrato/[id]/creado` |

## 2. Quien vive ahí

| Cód. | Función | Dónde quedó |
|---|---|---|
| I-01 | Pestañas | Igual, con figuras |
| I-02 | El mes que manda | Inicio, la escena |
| I-03 | Avisos | Píldora «Avisos» de Inicio |
| I-04 | Varios contratos | Inicio y Mis pagos → Mis contratos; también Cuenta |
| I-05 | Cómo pagar | `/como-pagar`; botón **Pagar** de la escena de Inicio |
| I-06 | Lo enviado y reemplazarlo | `/enviado/[id]`; Mis pagos → «Ver los comprobantes que enviaste» |
| I-07, I-12, I-13 | Meses, recibos y lo que falta | Mis pagos: una ventana por mes → **su mes** |
| I-08, I-25 | Agregar un contrato con código | Igual |
| I-09 a I-11 | Reportar un pago, con o sin IA | Igual; mes, fecha y valor salen puestos con «Cambiar» |
| I-14 | Recibos | Mis pagos → el mes → recibo; el enlace viejo redirige |
| I-15 | El contrato y el contacto | Inicio → **Contrato** → Leer o enviar; cómo pagar, en `/como-pagar` |
| I-16 | Documentos, fotos y paz y salvo | Contrato: **Leer o enviar, Fotos de entrega, Paz y salvo** |
| I-17, I-18 | No renovar, terminar y cancelar | Contrato → **Me quiero ir**; cancelar, en el contrato |
| I-19, I-20 | Arreglos y contar uno | Pestaña Arreglos; terminados con «Ver los terminados» |
| I-21 | Avisos | Igual, `/alertas` |
| I-22 | Cuenta | Perfil, contratos, avisos y **Mis datos**. El permiso de leer comprobantes con IA: **Mis datos**. Asistente: la búsqueda |
| I-23, I-24 | Mi perfil y mis contratos | Igual |

## 3. Entrada y asistente

| Cód. | Dónde quedó |
|---|---|
| E-01 a E-07 | Igual; la bienvenida con la escena nueva |
| S-01 a S-08 | Igual dentro del chat. Se entra por «Busca o pregunta algo». Si la IA está desactivada lo dice «Quién ve lo tuyo» |

## 4. Rutas de EA1

| Ruta | Dónde se entra hoy |
|---|---|
| `/me-pago` | Pagos → «Anotar un pago»; un mes; Cobrar → «Ya me pagó»; la búsqueda |
| `/pago/[id]/anular` | El recibo de ese pago y «No coinciden» |
| `/como-pagar`, `/reportar-pago`, `/enviado/[id]`, `/enviados` | Ver I-05, I-06 e I-09 |
| `/contrato/existente` | Contratos → «Nuevo contrato» → ya vive alguien (`/contrato/ya-vive`); la unidad libre; Inicio de la cuenta nueva |
| `/contrato/[id]/saldo`, `/mi-contrato/[id]/saldo`, `…/abonar` | Los pagos de esa persona («¿Te debía algo de antes?»); Inicio de quien vive ahí; `abonar` desde el saldo |
| `/enlaces` | **Cuenta → Quién ve lo tuyo**. Crear uno, en cada recibo |
| `/tus-datos` | **Cuenta → Quién ve lo tuyo** |
| `/mis-datos` | Cuenta → Mis datos (con el lector de comprobantes) |
| `/registro-inquilino`, puerta de la política | Igual |
| Unidad: `ficha`, `fotos`, `foto` | El lugar → Datos → «Lo que preguntan antes de arrendar»; El lugar → Fotos |
| Unidad: `precio` | La unidad libre → Precio |
| Unidad: `servicios`, `quien-paga` | El lugar → Servicios, y un mes → «Cambiar quién paga cada cosa» |
| `/avisos-celular`, `/mis-avisos` | Cuenta → Avisos |
| `al-dia` y `cierre` (los dos roles) | **Una sola pantalla por mes: `…/mes/[periodo]`**. Los enlaces y avisos viejos llegan a su mes |
| `servicio`, `subir-recibo`, `pago-recibo`, `anular-recibo` (los dos) | El mes → ese servicio |
| Inmueble: `compartidos`, `compartido`, `regla`, `repartir` | El inmueble → «Recibos que se reparten» |
| `/recibo-compartido/[id]` y `repartir`, `parte`, `reclamo`, `pago`, `anular` | «Recibos que se reparten» y Pagos |
| `/mi-contrato/[id]/partes`, `parte`, `reclamar` | Inicio (la tira) y dentro de ese mes |
| `historia` (los dos) | **El lugar → Historia**; quien vive ahí, Inicio → Historia |
| `/por-decidir`, `/contrato/[id]/decidir` | Inicio: la escena o la puerta Contratos |
| `/contrato/[id]/paz-completo`, `hoja-empresa` | **Contrato → Papeles** (el completo, dentro de Paz y salvo) |

## 5. Rutas nuevas de EA1-C

`/pendientes`, `/que-hacer`, `/que-hacer/[momento]`, `/de-quien`, `/quien-ve`, `/contratos-terminados`, `/contrato/ya-vive`,
`/contrato/[id]/{papeles,cambiar,como-termina}`, `/contrato/[id]/mes/[periodo]`, `/inmueble/[id]/unidad/[unidadId]/lugar`,
`/mi-que-hacer` y `/mi-contrato/[id]/mes/[periodo]`.

## 6. Lo que se dice distinto o ya no se dice

- Inicio ya no muestra plata (R24): el recaudo y el total que deben están en «Lo que has recibido».
- «Van $X en este contrato» salió de Mis pagos; cada mes tiene su valor y su recibo.
- Se quitaron los resúmenes que repetían lo que se ve («3 inmuebles, 4 unidades», «3 por hacer», «Al día» en cada unidad).
- «Faltan N días» se cambió por la fecha.
