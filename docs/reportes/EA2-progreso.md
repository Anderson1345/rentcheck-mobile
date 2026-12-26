# EA2 — Progreso

Estado: TERMINADO

Rama: `claude/ea2-etapa-4`, desde `feat/ea1-etapas-1-3` (`3fc8c47`).

## Fases
- [x] B0 · Base
- [x] B1 · Lo que la app pidió en EA1
- [x] B2 · Un arreglo, quien arrienda
- [x] B3 · Un arreglo, quien vive ahí, y quién paga
- [x] B4 · Entrega aceptada
- [x] B5 · Acuerdo de pago
- [x] B6 · Papeles y expediente
- [x] B7 · «Mi arriendo»
- [x] B8 · Tomar una invitación
- [x] B9 · Unir y comprobar
- [x] B10 · Segunda vuelta

## Línea base (rama recién creada, sin cambios)
- `npx tsc --noEmit`: 0 errores. `npm run lint`: 0. `npm test`: 205 suites y 4281 pruebas en verde (70 s).

## R27 · Quién decidía hoy la mora o cuánto pagar (escrito antes de tocarlo)
| Lugar | Archivo | Qué miraba |
|---|---|---|
| Lo que falta de un mes | `pagos/reglas.ts` (`montoSugerido`, `avisoDeMonto`, `comparacionDePago`), `pagos/presentacion.ts` (`saldoDe`, `compararReportadoEsperado`) | canon menos aprobado, sin el descuento |
| Meses que debe | `pagos/presentacion.ts` (`deudaDelContrato`), `inmuebles/periodosUnidad.ts`, `inicio/cobrar.ts` (`mesesVencidos`) | `estado` VENCIDO o PARCIAL |
| Qué meses se pueden pagar o anotar | `pagos/reglas.ts` (`periodosReportables`, `periodoInicial`) | `estado`; ofrecía un mes que ya está en un acuerdo |
| Inicio de quien vive ahí | `inquilino/mesQueManda.ts`, `v6/inquilino/InicioContrato.tsx` | `estado` y canon |
| Mis pagos | `inquilino/misPagos.ts`, `v6/inquilino/MisPagosContrato.tsx` | `estado` |
| Inicio de quien arrienda | `inicio/cola.ts`, `inicio/momento.ts` | `mora` y `morosos` del Panel: ya son del servidor |
| Pagos (una ventana por persona) | `v6/pagos/pisos.ts` | `morosos` del Panel y `estado_pago`: ya son del servidor |
| Pagos de una persona | `contrato/[id]/estado-cuenta.tsx` | `deudaDelContrato` |
| Ventanas | `v6/Escena.tsx` (`VENTANA_DE_ESTADO`), `v6/pagos/meses.ts` | `estado` |
| El mes | `v6/mes/arriendoDelMes.tsx` (`DEBE`, `comoVaElArriendo`, `arriendoDePeriodo`), `servicios/textos.ts` (`loQueFaltaDelMes`) | `estado`, canon y la fecha del celular |
| Cobrar y su mensaje | `cobrar.tsx`, `v6/pagos/CobrarleA.tsx`, `cobro/useRecordatorio.ts` | `morosos` del Panel; el mensaje hablaba siempre del total |
| Cómo pagar, enviar comprobante, efectivo | `como-pagar.tsx`, `reportar-pago.tsx`, `v6/inquilino/{PasoMes,ReportarEfectivo}.tsx` | `montoSugerido` |
| Anotar un pago | `v6/pagos/AnotarPago.tsx` | `montoSugerido` |
| Revisar un pago y su resultado | `v6/pagos/{RevisarPago,PagoResuelto,DatosDelPago}.tsx`, `pago/[id]/anular.tsx` | `periodo_cuenta` |
| Recibo de quien vive ahí | `mi-contrato/[id]/recibo.tsx` | `estado` PARCIAL |

## Bitácora
- 2026-12-26 06:52 UTC · Primera sesión: rama creada.
- B0 cerrada: 210 suites, 4565 pruebas, tsc y lint en 0.
- B1 cerrada: 211 suites, 4584 pruebas, tsc y lint en 0. Rutas nuevas: `/inmueble/[id]/unidad/[unidadId]/historia` y `/mi-contrato/[id]/pagos-anotados`.
- B2 cerrada: 212 suites, 4626 pruebas, tsc y lint en 0. Rutas nuevas: `/mantenimiento/nuevo` y `/mantenimiento/[id]/{datos,agregar,como-quedo,proponer,cobro}`.
- B3 cerrada: 212 suites, 4633 pruebas, tsc y lint en 0. Rutas nuevas: `/solicitud/[id]/{agregar,sigue,descuento,cobro}`, `/contrato/[id]/otros-cobros` y `/mi-contrato/[id]/otros-cobros`.
- B4 cerrada en el segundo commit: el primero (15e9bcf) subió con 1 prueba en rojo por un descuido mío (la puerta de «Fotos de entrega» de quien vive ahí); se corrigió enseguida. Rutas nuevas: `/contrato/[id]/{entrega,acta,comparar}` y `/mi-contrato/[id]/{acta,comparar}`.
- B5 cerrada: tsc y lint en 0, suite completa en verde (comprobada antes del commit). Rutas nuevas: `/contrato/[id]/{acuerdo,proponer-acuerdo}` y `/mi-contrato/[id]/{acuerdo,proponer-acuerdo}`.
- B6 cerrada: tsc y lint en 0, suite completa en verde (comprobada antes del commit). Rutas nuevas, en los dos roles: `/{contrato,mi-contrato}/[id]/{expediente,cartas,carta,guardar-carta,anular-paz}`.
- B7 cerrada: tsc y lint en 0, suite completa en verde (comprobada antes del commit). Rutas nuevas: `/mis-arriendos`, `/mi-arriendo/nuevo`, `/mi-arriendo/[id]` y sus pantallas `editar`, `pagos`, `mes`, `pago`, `danos`, `dano`, `fotos`, `invitar` y `quien-arrienda` (esta es de B8).
- B8 cerrada: tsc y lint en 0, suite completa en verde (comprobada antes del commit). Rutas nuevas: `/invitacion` y `/invitaciones`.
- B9 cerrada: tsc y lint en 0, suite completa en verde (comprobada antes del commit). No hay rutas nuevas. Inventario en `EA2-inventario.md`.
- 2026-12-26 09:51 UTC · Retomo: sigue B10 (segunda vuelta).
- B10, revisión: dos lecturas independientes y la mía. Lo encontrado y corregido va en `EA2.md`. Suite: 220 suites, 4864 pruebas; tsc y lint en 0. Después: 61 vistas en el navegador, lectura de todos los textos y casos difíciles.
- B10 cerrada: 221 suites, 4884 pruebas, tsc y lint en 0. Reporte en `EA2.md`. Terminado.

## Decisiones que tomé solo
- **B0, rama:** el sistema de la nube propone otra rama; usé `claude/ea2-etapa-4`, que es la que autoriza el encargo.
- **B0, mes en acuerdo:** no se ofrece para pagar ni anotar (el servidor responde `MES_EN_ACUERDO`). Su ventana es la oscura con «En acuerdo»; con una cuota vencida, la roja con «Cuota vencida».
- **B0, mes pagado en parte que no se ha vencido:** ventana oscura con «Falta una parte», no roja.
- **B0, «Apartamento»:** con letra grande dice «Apto» (se lee «Apartamento» en voz alta), porque la palabra no cabe en media pantalla y no se parten palabras.
- **B0, pagar aparte:** `me-pago` y `mi-contrato/[id]/abonar` reciben `cobroId` o `cuotaId`; son los formularios de siempre.
- **B1, unidad libre con arreglos pendientes:** la cuarta puerta es siempre Historia; los arreglos pasan a una franja, para no tener cinco puertas.
- **B1, contratos anteriores:** siguen donde estaban y además al final de la historia del lugar.
- **B1, varios pagos anotados:** en Inicio son una sola cosa («Rodrigo anotó 3 pagos tuyos») que abre su lista.
- **B1, juegos de llaves:** sale el número de la última devolución; si no hay, 1, a la vista y con más y menos.
- **B2, servidor viejo:** si el arreglo no trae `seguimientos`, la pantalla y la confirmación quedan como antes.
- **B2, «¿Cómo quedó?»:** son varias peticiones. Primero queda terminado; si falla la foto, la factura o la propuesta, se dice qué falta y se repite solo eso.
- **B2, «La factura»:** se abre aparte (texto subrayado), para no mostrar dos selectores de archivo seguidos. No hay un ícono de factura y no creé uno.
- **B2, nombre y celular de quien arregla:** dos campos, porque el servidor los guarda por separado.
- **B3, «¿Quedó bien?»:** la captura dice que se puede abrir otra vez; el servidor lo cierra con «Quedó bien». El texto dice que, si se daña de nuevo, se pide uno nuevo.
- **B3, responder un cobro:** lleva la casilla «Entiendo lo que esto significa», que pide R28 aunque la captura no la muestra.
- **B3, meses del descuento que todavía no están en la cuenta:** se calcula lo que queda con el arriendo de hoy, y se dice.
- **B3, arreglos de antes de la etapa 4:** si no se sabe cuándo quedaron, no se pregunta «¿Quedó bien?».
- **B4, dónde está:** «Fotos de entrega» queda igual; si el servidor recibe actas, su botón principal es «Revisar y enviar». Cómo va la última sale ahí mismo.
- **B4, notas a medio escribir:** se guardan solas, cifradas en `expo-secure-store`, y se borran al aceptar y al cerrar la sesión. Si llega otra versión, las de fotos que ya no están se muestran para escribirlas otra vez y no se envían.
- **B4, no hay «No acepto»:** el servidor no lo tiene. La pantalla dice que, si algo no está así, se anota.
- **B4, juegos de llaves:** arranca en 1 si no hay una versión anterior; está a la vista.
- **B5, cuánto saldría cada mes al responder:** el acuerdo propuesto no lo trae; se pide la vista previa con sus mismas cuotas. Si falla, esa línea no sale y se puede responder igual.
- **B5, «No aceptar»:** sale como tercer botón, igual al de «Pedir otro plazo».
- **B5, fecha de la primera cuota:** propone dentro de un mes, a la vista y con «Cambiar».
- **B5, cuota vencida:** «Terminar» explica si queda terminado de una vez o si el otro tiene que aceptar.
- **B5, Cobrar:** pide los acuerdos de la persona que se está cobrando (una petición) para saber si tiene cuota vencida o si se le puede proponer un acuerdo.
- **B6, expediente:** espera hasta 180 s y no se repite solo si el servidor no contesta, porque cada pedido cuenta para el límite por hora. Para poder cancelar amplié `api.descargar` en `src/api/cliente.ts`; lo que ya se descargaba sigue igual.
- **B6, secciones:** todas vienen encendidas (la captura trae apagadas las fotos).
- **B6, meses:** se escogen con el calendario del teléfono; se dice que cada mes va completo.
- **B6, avisos de cobro en el asistente:** al abrir WhatsApp desde el chat también queda anotado (solo el medio). Si hoy ya se abrió desde otro teléfono solo se consulta en Cobrar, para no hacer una petición por persona en la lista del chat.
- **B6, llamadas:** si hoy ya se abrió una, se dice; no se bloquea otra.
- **Pruebas, `pruebas/caminos.tsx`:** la espera después de abrir una pantalla da varias vueltas cortas en vez de una. Con el computador cargado, una pantalla que pide un dato después de otro no alcanzaba a pintarse y la prueba fallaba a veces.
- **B7, «Vivo en arriendo»:** la entrada ya existía en la bienvenida (código o cuenta sin código). El Inicio sin contrato suma «No tengo código: lo llevo yo».
- **B7, Cuenta:** «Lo que llevas tú» va en texto subrayado, porque ya hay cuatro puertas.
- **B7, varios a la vez:** en las pestañas se ve uno y se cambia desde Inicio. Cuál se está viendo vive solo en memoria.
- **B7, «Solo lo ves tú»:** con una invitación abierta dice además que quien la tenga ve lo compartido, porque es la verdad.
- **B7, «Doña Elvira todavía no los ha visto» (captura):** no se dice, porque el servidor no sabe quién abrió el enlace.
- **B7, fecha de pago que ya pasó:** no se cuentan días ni se dice que está vencido; solo «sin anotar».
- **B8, pagos recibidos:** ninguno viene marcado (la captura los trae marcados): quien arrienda dice cuáles recibió. Hay «Los recibí todos».
- **B8, datos:** son los tres pasos de «Ya vive alguien ahí», ya llenos, y al final «Revisa los datos». Ese formulario recibió un modo sin borrador ni envío propio; registrar un arriendo sigue igual.
- **B8, cuentas desde:** propone desde el primer mes anotado, porque un pago marcado de antes no entra. Si alguien lo cambia, se avisa antes de enviar.
- **B8, corregir una que ya se envió:** el código no se guarda, así que después de salir hay que abrir otra vez el enlace; la lista lo dice.
- **B8, avisos de una invitación:** el servidor no manda cuál es; llevan a la lista de cada rol.
- **B9, orden en Inicio:** lo nuevo va después de lo que ya esperaba respuesta (pagos por revisar, desacuerdos, reclamos, partes y servicios) y antes de Cobrar, en el orden del encargo.
- **B9, una por una:** cuotas (una por persona), acuerdos y cobros salen cada uno en «Lo que te toca», porque no hay una lista que los junte.
- **B9, quien vive ahí:** no tiene pantalla de pendientes. Lo primero es la escena, tres más quedan a la vista y el resto se abre ahí mismo («Y 4 cosas más por responder»).
- **B9, invitación tomada con contrato:** sale en Inicio como pide el encargo; es una petición más (de 8 a 9), después de lo del contrato.
- **B9, «Mi arriendo» con invitación tomada:** pasa a ser la escena, y el mes queda en una franja con la misma acción.

- **B10:** las decisiones, los errores encontrados y las dudas nuevas están en `EA2.md` (secciones e y f).

## Pruebas que cambié, y por qué
- `alertas/presentacion.test.ts`: de 33 a 59 tipos de aviso.
- `ea1PagosInquilino.test.tsx`: la ventana de un mes con desacuerdo dice «No coinciden» en vez de «Por revisar» (B1 lo pide).
- `galeriaV6.test.tsx`, `inmuebleCrear.test.tsx`: suman las piezas nuevas y «Apartamento».
- `ea1Cuenta.test.tsx`: la política de quien arrienda va en la petición del registro; antes se mandaba después de entrar. Sumé el caso de la política que cambió.
- `unidadesPantallas.test.tsx`: la unidad libre tiene cuarta puerta, «historia».
- `cobrarArrendador.test.tsx`: al abrir Cobrar se piden, además del Panel, los acuerdos y los avisos de cobro de esa sola persona.
- `asistentePuntaAPunta.test.tsx`: «Escribir» no mandaba nada al servidor; ahora anota que se abrió WhatsApp (B6).
- `mantenimiento/presentacion.test.ts`: `nombreDeArreglo` recibe el arreglo (con su título), no solo el texto.
- `ea1Decidir.test.tsx`: el paz y salvo completo manda `juegos_de_llaves`.
- `ea1cCaida.test.tsx`: Inicio de quien vive ahí pasa de 8 a 9 peticiones (la lista de «Mi arriendo», por la invitación tomada).
- `portalInquilino.test.tsx`: la prueba de los alias viejos `/inquilino/mi-*` deja pasar `/inquilino/mi-arriendo`, que es una ruta de verdad.
- `ea1Pantallas.test.tsx`: suma las 45 pantallas nuevas.
- `ea2Cola.test.tsx`: la persona con cuotas vencidas está en mora en ese ejemplo; si no lo está, la fila lleva al acuerdo (B10).
- `ea2Acuerdos.test.tsx`: la franja «Acuerdo de pago» lleva el id del vigente (B10).
- `ea2MiArriendo.test.tsx`: «Dejar de llevarlo» ahora lleva casilla y botón rojo, porque no se deshace (B10).
- `inventarioContrato.test.tsx`: las fotos de entrega ahora se reducen antes de subir; la prueba lo comprueba (B10).
- `ea2Base.test.tsx`: en una cuota o un arreglo se pregunta «¿Cuánto pagaste?» (B10).
- `ea2Papeles.test.tsx`: retirar un papel lleva casilla y botón rojo (B10).
- `pagosInquilino`, `portalInquilino` y `navegacionArrendador`: el servidor de mentira responde la lista de «Mi arriendo», porque sin ella la pestaña ahora dice que no pudo cargar (B10).

## Dudas para Jesús
- `POST /pagos` (quien vive ahí) no documenta `concepto`, `cobro_arreglo_id` ni `cuota_id` en el OpenAPI, aunque el reporte del servidor dice que van así. La app los manda igual que en `POST /contratos/{id}/pagos`. Conviene probarlo con el servidor real.
- El OpenAPI no dice con qué nombre viene la cuota en `detalles` de `MES_EN_ACUERDO` y `CUOTA_ANTERIOR_PENDIENTE`. La app espera `cuota_id`; si no viene, lleva a la cuenta.
