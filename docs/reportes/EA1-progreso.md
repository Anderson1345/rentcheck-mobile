# EA1 — Progreso

Encargo: `..\_diseno\app\EA1-ENCARGO.md`. Rama `feat/ea1-etapas-1-3`, desde `main` (152208d, con RV6).

## Línea base (en `main`, 24/12/2026)
- `npx tsc --noEmit`: sin errores.
- `npx jest --maxWorkers=2`: 174 suites, 3485 pruebas, todas pasan (204 s).

Al regenerar los tipos, `tsc` señala: `ANULADO` en `enviados.tsx`, 14 `TipoAlerta`, `EFECTIVO_NO_RECIBIDO` y los
datos de prueba de pagos, solicitudes, contratos y panel. Es la lista de trabajo de A0.

## A0 · Base
Plan:
1. Tipos nuevos; módulos de `src/api/` y `src/consultas/` por tema, con claves que cuelgan de la raíz de cada rol.
2. `api.post`/`patch` con cabeceras (clave de idempotencia) y descarga de PDF con el token.
3. `useEnvio`: un solo envío a la vez, refresca todo lo del rol, el error no borra lo escrito.
4. Presentación de todo estado de pago, con respaldo para un valor desconocido y para el servidor viejo.
5. 14 alertas con dibujo, título y destino; textos de los códigos nuevos.
6. Seis piezas y 7 dibujos en la galería.
7. Nulos en cédula, matrícula y mascotas; «arriendo» en los errores de la unidad.

Hecho:
- Tipos regenerados. Lo que un servidor viejo no manda es opcional (`ConServidorViejo`), así TypeScript obliga a decir qué se ve sin ese dato.
- `src/pagos/situacion.ts`: cómo está un pago; un valor desconocido se dice «Pago», sin color.
- `servidor` y `navegacion` en `src/pruebas/`: caminos enteros con un servidor de mentira.
- Ruta desconocida en el servidor viejo (404 «Cannot POST …»): «Esto todavía no está disponible».
- Al editar un inmueble sin matrícula se puede guardar lo demás sin inventarla.

Pruebas existentes cambiadas:
| Prueba | Antes | Después | Motivo |
|---|---|---|---|
| `alertas/__tests__/presentacion.test.ts` | 19 tipos | 33 tipos | El servidor tiene 14 más |
| `unidadesPantallas.test.tsx` | «Escribe el canon base.» | «Escribe el arriendo.» | A0.6 |
| `api/__tests__/errores.test.ts` | ejemplo 404 con mensaje «Cannot GET /x» | mensaje «El pago no existe.» | «Cannot GET» ahora significa que el servidor no conoce la ruta |
| `galeriaV6.test.tsx` | 9 secciones | 13 | Se agregan las piezas nuevas |

Pruebas de lo tocado: 53 suites, 1203 pruebas, bien (más las nuevas de A0).

## A1 · Pagos de quien arrienda
Lo que hoy permiten y debe seguir: aprobar con confirmación, rechazar con motivo y mensaje, ver el comprobante grande o
el PDF, pasar al siguiente de la cola, ver y compartir el recibo, comprobarlo y copiar la huella; cobrar por WhatsApp o
llamar; ver el mes a mes y sus recibos.
Plan:
1. API: anotar (con clave), anular, versiones y cierre del desacuerdo.
2. `/me-pago`: quién (si no se sabe), mes, valor, cuándo, cómo y, en efectivo, quién entregó y recibió.
3. `/pago/[id]/anular`: motivo, qué va a pasar, casilla y botón rojo.
4. `RevisarPago`: efectivo sin hueco de foto, «Sí, los recibí» / «No los he recibido». Ya resuelto pasa a `PagoResuelto`.
5. Pieza `Aclarar` (dos versiones, agregar texto o foto y ceder), igual para los dos roles.
6. Recibo: medio, quién anotó, entregó y recibió; «Anulado».
7. Entradas a «Ya me pagó»: Cobrar, la unidad, los pagos de alguien y Pagos.

Hecho (todo lo de antes sigue; las pruebas existentes de esas pantallas pasan sin cambios, salvo la de abajo):
- Rutas nuevas: `/me-pago` (`?contratoId=`, `?periodo=`) y `/pago/[id]/anular`.
- «No los he recibido» muestra de una vez las dos versiones. La captura 143 pone «Escribirle» abajo: van Llamar y
  Escribir; si ese mes está atrasado, Escribir pasa por Cobrar (reglas de horario).
- Un mes pagado en parte ahora muestra el recibo de cada abono: sin eso no se podía anular un abono.
- Un abono al saldo de antes trae un período, pero ya no aparece como pago de ese mes.
- «Pagos que no aprobaste» también lista los anulados. En Pagos, «No coinciden» lleva a cada desacuerdo.
- Quitado de las capturas: «Era de otra persona» (no es un motivo del servidor), la hora en que entregó la plata (el
  servidor guarda el día) y «no lo ha visto» (el servidor dice si respondió, no si lo vio).
- Petición para el servidor: el recibo de un pago anulado no se puede descargar (409 `PAGO_NO_APROBADO`).

Rotura a propósito: mandar siempre `confirmar_duplicado`. La detectan 3 pruebas de `ea1PagosArrendador`
(«POSIBLE_PAGO_DUPLICADO…», «propone el mes más viejo…», «con saldo de antes…»). Revertida.

Prueba existente cambiada:
| Prueba | Antes | Después | Motivo |
|---|---|---|---|
| `cuadernoArrendador.test.tsx` (2 casos) | textos del mes sin acciones | más «Ya me pagó / Lo anotas y sale el recibo», y «Ver el recibo» en un mes pagado en parte | La pantalla ganó esas acciones |

Pruebas de lo tocado: 90 suites, 1767 pruebas, bien (21 nuevas en `ea1PagosArrendador`).

## A2 · Pagos de quien vive ahí
Lo que hoy permiten y debe seguir: ver cómo va el mes y pagarlo, copiar la llave, los datos y la referencia, enviar foto o
PDF (con IA o a mano), reemplazarlo, ver qué respondieron y el comprobante, ver y compartir el recibo, llamar o escribir.
Plan:
1. API: reportar con `medio` y sin foto en efectivo, responder un pago anotado y abrir un desacuerdo por anulación.
2. `/como-pagar`: Transferencia o Efectivo. `/reportar-pago?medio=EFECTIVO`: formulario propio, sin IA.
3. `/enviado/[id]` por situación: falta que confirme (145), te anotaron (146), no coinciden (147), anulado y lo de siempre.
4. Inicio: primero lo que espera respuesta; el mes pasa a una fila. Casos nuevos del mes: por confirmar y no coinciden.
5. Mis pagos: lo mismo en el detalle del mes. Un abono al saldo de antes no es de ningún mes.
6. Recibo: cómo, quién entregó, quién recibió y si quedó anulado.
7. Los avisos de pago anotado, anulado y de desacuerdo abren ese pago.

Hecho (lo de antes sigue; las pruebas existentes de estas pantallas pasan sin cambios):
- `/como-pagar` con Transferencia y Efectivo; `/reportar-pago?medio=EFECTIVO`; `/enviado/[id]` según la situación.
- El servidor no cambia el mes cuando hay efectivo por confirmar: la app lo dice en el inicio, en Mis pagos y en lo enviado,
  y nunca como pagado. Un mes pagado con un pago que no coincide dice «cuenta como pagado, pero no coinciden» (los dos roles).
- Inicio: lo que le anotaron o no coincide va en la franja; el mes queda en una fila que lleva a pagarlo.
- Lo respondido desde un enlace dice «Se respondió desde el enlace» y se puede corregir.
- Quitado de las capturas: «Ver cómo lo abre Rodrigo», «Confirma sin instalar nada» y la cita de la Ley 820 en los pasos de
  efectivo (también hay contratos de local y parqueadero, a los que no aplica).
- Servidor viejo: exige foto siempre. Se dice «Por ahora hace falta una foto…» y no se pierde nada.
- Pendiente para A3: abonar al saldo de antes desde este formulario.

Rotura a propósito: `mesQueManda` sin los casos «por confirmar» y «no coinciden». La detectan 2 pruebas de
`ea1PagosInquilino` («en el inicio» y «el inicio y Mis pagos lo dicen…»). Revertida.

Prueba existente cambiada:
| Prueba | Antes | Después | Motivo |
|---|---|---|---|
| `contratos/__tests__/lectura.test.ts` («tipos legibles») | 3 tipos de documento | 4, con «Contrato escrito» | El servidor tiene `CONTRATO_APORTADO`. Estaba en rojo desde A0: esa fase no la corrió; la encontró la suite completa |

Cierre de A2 (suite completa):
- `tsc` y `lint`: sin errores. `expo export`: bien.
- `jest`: 179 suites, 3566 pruebas; 1 en rojo (la de arriba), corregida y vuelta a correr.
- `expo-doctor`: 19 de 20. Falla la de versiones: Expo publicó parches nuevos de 12 paquetes. `package.json` no cambió en esta
  rama y actualizar dependencias no es parte del encargo.

## A3 · Un arriendo que ya existe
Lo que hoy permiten y debe seguir: hacer un contrato (nuevo, a medias, desde una unidad), empezar desde cero con un inmueble,
ver y compartir documentos, corregir contrato y persona, subir, alargar, terminar, ver la cuenta por meses y cobrar.
Plan:
1. `/contrato/existente` en tres pasos con borrador propio y cifrado; la clave del envío va en el borrador.
2. Entradas: inicio vacío, Contratos (pregunta «¿Ya vive alguien ahí?») y unidad libre.
3. Al terminar: invitar con el código o «Por ahora solo yo»; si supera el tope, se avisa.
4. Su contrato: «Registrado, sin contrato de RentCheck», subir el escrito, agregar la cédula; sin otrosí ni «generar».
5. Saldo de antes en los dos roles: ver, abonar, no estar de acuerdo, corregir. Avisos y pendientes llevan ahí.

Hecho (lo de antes sigue):
- `/contrato/existente` (`?unidadId=`, `?continuar=1`), `/contrato/[id]/saldo` (`?corregir=1`), `/mi-contrato/[id]/saldo` y `/mi-contrato/[id]/abonar`.
- La clave del envío queda en el borrador: cerrar la app sin respuesta y volver a guardar no registra dos arriendos.
- El borrador se borra al cerrar sesión, igual que el de contrato nuevo.
- La cédula solo la exige el servidor para hacerle después un contrato: la app lo dice así.
- El contrato escrito puede ser foto: se comparte con su tipo real y no como PDF.
- El saldo se corrige mientras no haya pagos ni la persona haya entrado; después, solo si no coinciden.
- El término y la última subida son opcionales; `termino_meses`, forma de pago y datos de recaudo se completan en «Corregir el contrato».

Pruebas existentes cambiadas:
| Prueba | Antes | Después | Motivo |
|---|---|---|---|
| `contratosLectura.test.tsx` (2) y `navegacionArrendador.test.tsx` (1) | «Hacer un contrato nuevo» abría `/contrato/nuevo` | Toca además «No, hacer un contrato nuevo» | El encargo pide preguntar primero si ya vive alguien ahí |

## A4 · Enlaces privados
Lo que hoy permite el recibo y debe seguir: ver el papel, enviar o descargar el PDF, comprobarlo, copiar la huella y anular.
Plan:
1. En el recibo, «Enviar por enlace»: que lo vea, o que diga si está bien (solo si falta su respuesta). Al crearlo se abre compartir.
2. La dirección vive en el estado de la hoja: al cerrarla se pierde. Nunca en ruta, caché ni registros.
3. `/enlaces`: abiertos, respondidos y los que ya no abren; para qué, con quién, cuándo vence, qué respondieron. Anular.
4. Se llega desde el recibo y desde Pagos. Un estado desconocido se ve neutro.
5. Donde se dice quién respondió: «Se respondió desde el enlace», nunca el nombre.

Hecho (el recibo conserva todo lo que hacía): `/enlaces`; «Enviar por enlace» en el recibo; fila «Enlaces que enviaste» en Pagos y en la hoja.
- Crear un enlace no acepta clave: sin respuesta se pide mirar primero la lista, y un doble toque hace un solo envío.
- Tocar un enlace abre su pago. El servidor no dice si ya lo abrieron: se quitó «Lo abrió hoy» de la captura.
- También se quitó «Ver cómo lo abre Julián»: abrirlo gastaría la dirección, y la app no la guarda.

## A5 · Cuenta y datos
Lo que hoy permiten y debe seguir: entrar con código (y por enlace), crear cuenta de quien arrienda, entrar, recuperar; Cuenta con llave, perfil, contratos, lector con IA y salir.
Plan:
1. «Vivo en arriendo» abre una hoja: «Tengo un código» (lo de siempre) y «No tengo código» (`/registro-inquilino`).
2. La política se acepta al crear cualquier cuenta. El servidor solo la recibe en el registro sin código: en los otros dos se manda apenas hay sesión, y si no llega la vuelve a pedir la puerta.
3. Puerta de la política sobre los dos roles, si el perfil lo dice: resumen, leerla completa, aceptar; o salir, descargar, cerrar la cuenta.
4. «Tus datos» en los dos roles (`/tus-datos`, `/mis-datos`): descargar, cerrar las demás sesiones, cerrar la cuenta.
5. La sesión aprende a cambiar de token sin cerrarse: un 401 del token viejo mientras tanto no la bota.
6. Al cerrar la cuenta se borran sesión, borradores, recordatorios, preferencias e imágenes guardadas.

Hecho: hoja «¿Tienes un código?» en la bienvenida; `/registro-inquilino`; `/tus-datos` y `/mis-datos`; puerta de la política en los dos layouts; el inicio sin contrato explica los tres pasos para unirse. Todo lo de antes sigue.
- «Cerrar mi cuenta» en vez de «Borrar mi cuenta»: el servidor conserva contratos, pagos y recibos.
- La contraseña aparece al marcar la casilla. Tras varias equivocadas el servidor bloquea 15 minutos y la app lo dice.
- Si la política no se puede leer al crear la cuenta de quien arrienda o con código, no se bloquea: la pide la puerta al entrar.
- El archivo de mis datos es JSON, tal como lo da el servidor. La app no lo guarda.
- La política todavía es un borrador (lo dice el servidor) y la puerta lo muestra.
- Los recordatorios guardados antes de esta versión no tienen índice: solo son una fecha, y se quedan hasta desinstalar.

Pruebas existentes cambiadas:
| Prueba | Antes | Después | Motivo |
|---|---|---|---|
| `accesoRediseno` (2), `pantallas` (1), `apkDemo` (1) | «Tus arriendos, al día», «Soy inquilino», «Me dieron un código» | «Las cuentas del arriendo, claras para los dos», «Vivo en arriendo», «Quiero ver mis pagos y recibos» | Textos de la captura 1 |
| `accesoRediseno`, entrada de quien vive ahí | Abría `/activar` directo | Toca además «Tengo un código» | El encargo pide ofrecer las dos entradas |

Cierre de A5 (suite completa): `tsc` 0; lint sin errores; 182 suites, 3613 pruebas pasan; `expo export` bien; `expo-doctor` 19/20 (solo parches nuevos de Expo, igual que en A2).

## A6 · Ficha del lugar
Lo que hoy permiten y debe seguir: unidad libre, ocupada y por empezar (precio, cómo es, faltan datos, quién la tuvo, arreglos, fotos de entrega, inmueble), editar (portada, campos, copiar, eliminar) e inventario (dos momentos, zonas, cola con reintento, guardadas).
Plan:
1. Filas «Fotos» y «Datos y lo que incluye» en la unidad (tres caras) y en editar. Con un servidor viejo no aparecen.
2. `/inmueble/[id]/unidad/[unidadId]/ficha`: todo lo que se pregunta una vez. Solo se ven los campos que el servidor dice que aplican; lo vacío dice «Sin responder». Manda solo lo que cambió.
3. `/…/fotos`: por espacio, varias a la vez, con cola; y `/…/foto?fotoId=`: nombre, se ve u oculta, mover, repetir y quitar.
4. Entrega: las fotos de la ficha que aún no están, con «Sigue igual» y «Repetir». Subir a mano queda igual.

Hecho. Nuevas rutas: `/inmueble/[id]/unidad/[unidadId]/{ficha,fotos,foto}`. La portada, las tres caras de la unidad, editar e inventario conservan todo; escoger el lugar de la foto pasó a una pieza común (`EscogerZona`).
- Qué campos aplican sale de `faltan` y de lo que ya tiene respuesta: la regla no se repite en la app.
- Las fotos suben solas al escogerlas (hasta 20 en total, el tope del servidor), comprimidas.
- «Repetir» sube la nueva antes de quitar la de antes: si algo falla no se pierde ninguna.
- En la entrega cada foto conserva el día en que se tomó: se quitó «quedan confirmadas con la fecha de hoy» (el servidor guarda el día original).
- Se quitó todo lo del anuncio. «Se ve / Oculta» hoy solo decide si la foto se escoge sola para la entrega.
- No hay «Historia del lugar» (26): el servidor da la historia por contrato, no por unidad. Quedan «Quién la tuvo antes» y Arreglos.
- La unidad nueva (30) no salta a las fotos: se vuelve a la lista como hoy y las fotos quedan en la unidad.

Pruebas existentes cambiadas: ninguna.

## A7 · Ingresos de 12 meses y avisos
Lo que hoy permite Ingresos y debe seguir: 3 y 6 meses, este año con su porcentaje, elegir o arrastrar un mes, lista, por inmueble con filtro, mes en curso y fecha de corte.
Plan:
1. Con `ultimos_12_meses`: se suma «12 meses», abre ahí todo el año (sin caso especial de enero), y cada mes trae su año anterior y su desglose por inmueble aunque cruce de año. Sin ese dato, todo queda como hoy.
2. `/avisos-celular` y `/mis-avisos`: un interruptor por grupo del rol, que rige al tocarlo. Un grupo desconocido se ve neutro.
3. Dice claro por qué todavía no llegan: el servidor no los manda, la app corre en Expo Go o esta versión no registra el celular.
4. Fila «Avisos al celular» en Cuenta, para los dos roles.

Hecho. Rutas `/avisos-celular` (arrendador) y `/mis-avisos` (inquilino).
- Con los 12 meses, Ingresos abre en «12 meses» y «Este año» sigue en la barra con su porcentaje. Doce meses en cero no se dibujan.
- 12 meses no se compara con el año anterior en la cifra grande: el servidor no da ese total y el mes en curso va incompleto. Cada mes sí.
- La pantalla de avisos dice siempre que todavía no llegan, también con `disponible: true`: esta versión no registra el celular. Al agregarlo basta cambiar `REGISTRA_EL_CELULAR` en `src/cuenta/avisos.ts`.
- Se quitaron «Me preguntaron», «Resumen del mes» y «Guardar» (185): cada interruptor rige al tocarlo.

Pruebas existentes cambiadas: ninguna.

## A8 · Todo al día
Lo que hoy permite: la unidad ocupada lleva a «Pagos y recibos» (estado de cuenta); quien vive ahí llega a sus pagos por la pestaña.
Plan:
1. Tablero por rol: `/contrato/[id]/al-dia` y `/mi-contrato/[id]/al-dia`, con otro mes, qué falta y la acción que toca. «Pagos y recibos» queda adentro; con un servidor viejo la fila de siempre sigue en la unidad.
2. Cada servicio (`…/servicio`): sus recibos, foto y comprobante, confirmar, anotar que se pagó y anular.
3. Subir un recibo (`…/subir-recibo`), pagado o no, con foto y comprobante en dos envíos; el posible repetido pregunta.
4. Quién paga cada cosa (`/inmueble/…/servicios` y `/quien-paga`), desde este mes o el que viene.
5. En Pagos: lo que falta confirmar.

Hecho. Rutas nuevas: `/contrato/[id]/{al-dia,servicio,subir-recibo,pago-recibo,anular-recibo}`, las mismas en `/mi-contrato/[id]/…`, y `/inmueble/[id]/unidad/[unidadId]/{servicios,quien-paga}`.
- La fila «Todo al día» reemplaza a «Pagos y recibos» solo cuando el servidor responde el tablero; si no, queda la de siempre.
- `SIN_RECIBO` va en gris y no se cuenta entre lo que falta.
- «Cobrar el arriendo» sale solo si ya se venció. Se quitó «Debe $3.300.000» del botón (156): el tablero es de un solo mes.
- Sin lectura con IA: se quitaron «Esto leímos» y «Es el recibo de este mes» (160). La persona dice el valor y si ya se pagó.
- Lo que dice quien vive ahí sin comprobante termina en «Falta que Rodrigo confirme», nunca en «al día».
- «Déjalo escrito también en el contrato» (157) es un consejo: el servidor no lo pasa al contrato.
- `servicios_por_confirmar` del Panel sale en Pagos.

Rotura a propósito: contar `SIN_RECIBO` como deuda en `resumenDelMes`. La detectaron 3 pruebas de `ea1Servicios` («el tablero › quien arrienda…», «… quien vive ahí…» y «sin recibo no es deuda…»). Revertida.

Pruebas existentes cambiadas: ninguna.

## A9 · El recibo que se reparte

Plan:
1. Inmueble: fila «Recibos que se reparten» → un servicio por fila, su regla, sus recibos del mes y «Repartir un recibo».
2. Regla (162): método, pesos por unidad, quien arrienda si entra, desde qué mes. La vista previa la hace el servidor sobre el último recibo.
3. Repartir (163): subir el recibo con el formulario de A8 y después la vista previa; se envía con su huella y `REPARTO_CAMBIO` la vuelve a pedir. Se puede cambiar solo ese recibo.
4. Cómo va (164) y la parte de cada quien: recibida, no recibida, pagarle a la empresa, anular.
5. Reclamo (165): corregir con vista previa o dejarlo igual con explicación.
6. Quien vive ahí (166, 167): sus partes, de dónde sale, «Ya di mi parte», «Algo no me cuadra» y las reglas. Las rutas usan la factura, no la parte: el id de la parte cambia con cada reparto.
7. Entradas: tablero, Pagos (por confirmar y reclamos), inicio de quien vive ahí y alertas.

Hecho. Rutas nuevas de quien arrienda: `/inmueble/[id]/{compartidos,compartido,regla,repartir}` y `/recibo-compartido/[id]/{index,repartir,parte,reclamo,pago,anular}`. De quien vive ahí: `/mi-contrato/[id]/{partes,parte,reclamar}`.
- «Cómo va» (164) no muestra cuánto te han dado ni cuánto falta en pesos: el servidor no da el total recibido y la app no suma. Dice «Te dieron 1 de 2» y quién falta.
- Sin lectura con IA (163). Solo entran las unidades con «Se reparte» ese mes; las demás salen en «No entran», con el camino para cambiarlo.
- La vista previa de la regla usa el último recibo real; sin recibo no se inventa. Un cambio de regla vale por defecto desde el mes que viene.
- Reclamo (165): título neutro con el motivo y «Si lo cambias, queda así», para no decir quién tiene la razón.
- Quien vive ahí (166) ve de los demás solo «Otra unidad» y su peso, sin nombres ni valores.
- «Ya di mi parte» no lleva foto: el servidor no la recibe. Los motivos de 167 son los del servidor.
- No hay recordatorio por WhatsApp de una parte. Las alertas de una parte solo traen el contrato: llevan a la lista.

Roturas a propósito, las dos revertidas:
1. Dejar enviar con la cuenta anterior a la vista (`Repartir.tsx`): 1 prueba («con un cambio a medio calcular no se puede enviar la cuenta anterior»).
2. Contar `EN_RECLAMO` como dado (`src/servicios/reparto.ts`): 2 pruebas («separa que te dieron de…» y «en reclamo o con el recibo anulado…»).

Pruebas existentes cambiadas: ninguna.
Cierre de A9: `tsc` 0, lint limpio, 186 suites y 3681 pruebas en verde, export de Android bien, `expo-doctor` con el mismo aviso de parches (12 paquetes; `package.json` sin tocar).

## A10 · Historia y cierre del mes
Lo que hoy permiten la unidad, el inicio de quien vive ahí, los dos detalles de contrato y el tablero queda igual: solo se agregan filas.

Plan:
1. Historia (110, 133): `/contrato/[id]/historia` y `/mi-contrato/[id]/historia`, la misma pantalla. Filtros, «Ver más» y el PDF de lo que se está viendo. Qué pasó lo dice el servidor; la app pone el dibujo, quién y a dónde lleva.
2. Lo reconstruido dice «No hay registro de quién lo hizo». Una entrada que la app no conoce se cuenta igual y no lleva a ninguna parte.
3. Cierre (168, 169): `…/cierre?mes=`, con «Estoy de acuerdo» sobre la huella que se vio. `CIERRE_CAMBIO` lo vuelve a mostrar y no acepta solo.
4. «Algo no está bien» lleva al estado de cuenta, al recibo de cada servicio o a los arreglos.
5. Entradas: «Historia del arriendo» en la unidad, el inicio y el contrato (también terminado); «Cómo cerró…» en el tablero.

Hecho. Rutas `/contrato/[id]/{historia,cierre}` y `/mi-contrato/[id]/{historia,cierre}`.
- El texto de cada entrada es el del servidor, sin nombres ni quién tiene la razón. Debajo va «Tú», el nombre de la otra persona o «No hay registro de quién lo hizo».
- Los meses pagados a tiempo salen en un solo renglón, como los junta el servidor; no se dibujan las ventanas de cada mes (110): llevan al estado de cuenta.
- El PDF de la historia es de lo que se está viendo: con un filtro, solo ese grupo.
- El sello «Todo pagado» solo sale si todo lo que tocaba está pagado y no hay un desacuerdo abierto. Sin recibo tampoco hay sello.
- Los enlaces y la ficha no llevan a ninguna parte para quien vive ahí: esas pantallas no son suyas.
- «Cómo cerró» toma el mes que se mira o, en el mes en curso, el anterior.

Pruebas: `ea1Historia` 13; 57 suites de lo tocado en verde. Existentes cambiadas: ninguna.

## A11 · Contratos por decidir y paz y salvo
Lo que hoy permite: crear el paz y salvo del arriendo (con confirmación, verificación si no hubo respuesta y qué falta), enviar y comprobar los que hay; aumentar, alargar y avisar desde «Cambiar o terminar». Todo sigue igual.

Plan:
1. Inicio: «Decidir si siguen N contratos» con la fecha más cercana del Panel → `/por-decidir`, en el orden del servidor.
2. `/contrato/[id]/decidir`: hasta cuándo, cómo ha pagado, arreglos y desacuerdos, y tres opciones que abren alargar, subir y avisar.
3. «No renovar» muestra primero la nota y la base legal del servidor.
4. `/contrato/[id]/paz-completo`: vista previa con los tres grupos, estado del lugar y llaves, casilla y botón rojo. Si no procede, el motivo y a dónde ir.
5. `/contrato/[id]/hoja-empresa`, solo en vivienda, con su aviso.

Hecho.
- El paz y salvo del arriendo queda como estaba; «Uno completo» es una fila en esa pantalla.
- 108 agrupa por mes de fin («3 contratos terminan en mayo», «Después»). Va una sola lista por fecha límite, como la da el servidor. No trae foto del lugar: va un dibujo.
- 109 dibuja las ventanas de los meses. El servidor da cuántos meses a tiempo, tarde, por confirmar y sin pagar: se dicen con palabras y «Ver mes a mes» abre el detalle.
- De la base legal el servidor manda identificadores: la app escribe la ley, el artículo y el numeral, sin copiar el texto.
- 42: se quitó «Te devolvió 2 juegos»: el servidor solo recibe si devolvió las llaves o no.
- 170: «Le tomas foto y queda aquí» pasó a «Guardas la respuesta que te den», porque no hay dónde guardarla. Se avisa que la hoja lleva la cédula.
- 38: no hay «Todo en un PDF»; el PDF de la historia está en «Historia del arriendo».
- El paz y salvo del arriendo ahora explica también el desacuerdo abierto y el saldo de antes.

Pruebas: `ea1Decidir` 18; 75 suites y 1547 pruebas de lo tocado en verde. Existentes cambiadas: ninguna.

## A12 · Pulido
Plan:
1. «Hoy te toca»: desacuerdos, reclamos, partes y servicios por confirmar, en orden y sin repetir un contrato en «Decidir» y «terminan pronto».
2. Los cuatro caminos de punta a punta, y una tabla con todas las pantallas nuevas: volver, sin conexión, letra grande y 360.
3. Código y dibujos sin uso.
4. `docs/diseno/v6/`, `AGENTS.md` e inventario de RV6.

Hecho.
- Con una sola cosa por responder, la fila abre esa cosa; con varias, Pagos. El inicio de quien vive ahí ya mostraba todo lo que da el servidor, sin repetir.
- Barra de «sin conexión» agregada en Decidir, el detalle de un servicio y el saldo de antes.
- Se quitó: `useMisServicios` y su petición, dos textos y tipos sin uso, y el dibujo `edificio_ladrillo`.
- `ea1Caminos`: los cuatro caminos, abriendo cada pantalla a la que lleva la anterior. `ea1Pantallas`: 46 pantallas nuevas (las de los dos roles; el registro de quien vive ahí se prueba en `ea1Cuenta`).
- Las pruebas de EA1 también se corrieron todas con letra 1,6 y 360 de ancho: 248 de 248. En la primera corrida fallaron 18 de `ea1Reparto` por tiempo (la primera pasó de 5 s con el PC ocupado y arrastró al resto). Se reprodujo cargando el PC y se dio más tiempo a las tres de caminos largos; con la misma carga pasan 74 de 74.
- Esto comprueba que nada se cae ni pierde sus botones. Que no se corte un texto hay que mirarlo en el teléfono.
- Inventario de RV6: se compararon con `main` las rutas, los títulos y los `testID`. Ninguna ruta ni archivo de pantalla se borró. Cambiaron ocho textos y todos tienen su equivalente; «Soy inquilino» es ahora «Vivo en arriendo», que pregunta si hay código y abre `/activar`.

Pruebas existentes cambiadas: `inicio/__tests__/cola.test.ts` solo suma tres; las que había quedan igual. En `src/pruebas/`, `navegacion.puedeVolver` y `servidor.caer`.
Cierre de A12: `tsc` 0, lint limpio, 190 suites y 3766 pruebas en verde (279 s), export de Android bien, `expo-doctor` 19 de 20 (12 paquetes con versión nueva; `package.json` sin tocar).
