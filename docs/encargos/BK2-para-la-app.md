# Lo que la app debe saber del servidor, etapa 4

> Copia de las secciones 8, 9 y 11 del reporte del servidor (BK2).

## 8. Lugares que suman o filtran pagos
| Lugar | Qué hace con `ARREGLO` | Qué hace con `CUOTA_ACUERDO` |
|---|---|---|
| Cuenta del contrato (`calcularCuenta`) | No paga ningún mes: solo baja lo pendiente de su cobro | Se reparte con `loQueCubrio` entre lo cubierto, de lo más viejo a lo más nuevo |
| `estado_pago` y mora (`estaEnMora`) | No cuenta: un cobro de arreglo nunca pone en mora | Un mes cubierto solo está en mora si hay una cuota vencida |
| Panel: ingresos del mes, tendencia, año, por inmueble y 12 meses | Suma una vez, el día en que se recibió | Igual |
| Panel: recaudo del mes | No suma: solo mira el arriendo | No suma |
| Panel: comprobantes por validar | Cuenta | Cuenta |
| Puntualidad, historia y «a tiempo» | No cuenta | Un mes pagado con cuotas no sale como «a tiempo» |
| Por decidir | No cuenta | El mes sale como `EN_ACUERDO` |
| Saldo de antes | No cuenta | Baja con lo que las cuotas le cubrieron |
| Tablero «al día» | No cuenta | Suma lo que cubrió de ese mes (corregido en G8) |
| Cierre del mes | Sale en `cobros` | Sale en `cuotas` y en lo pagado del mes que cubrió |
| Desacuerdos por mes | Solo el arriendo | Solo el arriendo |
| Asistente: último pago y mora | No sale como arriendo; se nombra su concepto | Igual; la mora sale de `estaEnMora` y dice qué cuota sigue |
| Recibos, avisos e historia | Dicen que es de un arreglo | Dicen de qué cuota es |
| ZIP del inmueble | Va si está aprobado, como `arreglo-…` | Va si está aprobado, como `cuota-de-acuerdo-…` |
| Precio sugerido | No lee pagos | No lee pagos |
| Paz y salvo de cánones y completo | No procede con un cobro aceptado pendiente | No procede con un acuerdo vigente |
| Expediente, mis datos y baja | Salen todos, con su concepto | Igual |

Un pago de `ARREGLO` se guarda con el mes anterior al inicio de la cuenta, como ya se hacía con el saldo de antes. Así la app publicada no lo toma por el arriendo de un mes. La lista de los lugares que llaman la cuenta, hecha antes de tocarla, está en `BK2-progreso.md`, en G3 y G5.

## 9. Diferencias, decisiones y dudas
**Diferencias con el encargo**
- **Recibo anulado:** tiene rutas propias (`…/recibo/anulado/pdf`). `GET /pagos/:id/recibo` sigue en 409 para un pago anulado, porque la app publicada lo usa.
- **Total comparable de los 12 meses:** va en `comparacion_12_meses`, porque `ultimos_12_meses` es una lista.
- **Rutas de arreglos del inquilino:** van en `/inquilino/solicitudes/:id/…`, que ya existía, y no en `/inquilino/solicitudes-mantenimiento/:id/…`.
- **Fotos del acta:** ver la casilla de G4.
- **Invitación tomada:** ver la casilla de G8.
- **De más:** `GET /contratos/:id/avisos-cobro`, avisos de visita y de seguimiento, y `anotada_por`, para que siempre se vea quién escribió un arreglo «pedido» por la otra parte.

**Decisiones que conviene conocer**
- Un acuerdo con una cuota vencida devuelve la mora a los meses que cubre. El saldo de antes y los arreglos cubiertos no la crean por sí solos.
- Un descuento de más de 120 meses no se admite: casi siempre es un valor mal escrito.
- Tomar una invitación ensaya la creación completa del contrato y la deshace. Si algo no se puede crear, lo sabe quien arrienda en ese momento.
- La foto y la nota de un pago de «Mi arriendo» nunca se comparten, ni escogiendo compartir fotos.
- El expediente no dice quién hizo un arreglo, tampoco en el de quien arrienda: es otra persona.
- El límite de 5 expedientes por hora suma PDF y ZIP de todos los arriendos de la persona.

**Errores encontrados y corregidos en el camino**
- Los campos que G1 agregó a las facturas cambiaban la huella de cierres ya aceptados.
- El tablero «al día» no sumaba lo que las cuotas pagaban de un mes.
- En el expediente, lo de un mismo día salía en orden contrario.

**Dudas para decidir**
1. **Perdonar un cobro de arreglo ya aceptado.** El encargo no lo pide. Hoy solo se puede anotar como pagado, y eso suma en Ingresos.
2. **Canon completo en un mes con descuento.** Lo de más se ve en la cuenta, pero no se pasa a otro mes.
3. **Anular una invitación ya tomada.** No le avisa a quien la tomó.
4. **Peso de las fotos en los PDF.** Bajarlo exige una librería de imágenes.
5. **`avisos-celular` de noche.** Conviene arreglar la prueba, que ya falla en main.
6. **Política de datos.** Sigue como borrador; una persona que sepa de leyes debe revisar las tablas nuevas, sobre todo el nombre y el teléfono de quien arregla.

## 11. Lo que la app debe saber para EA2
El contrato nuevo está en `docs/encargos/openapi-bk2.json`.

**Rutas nuevas**
```
POST /inquilino/contratos/{id}/pagos/responder-varios
GET /pagos/{id}/recibo/anulado/pdf
GET /inquilino/contratos/{id}/pagos/{pagoId}/recibo/anulado/pdf
POST /contratos/{id}/paz-y-salvo/{documentoId}/pedir-anulacion
POST /contratos/{id}/paz-y-salvo/{documentoId}/retirar-anulacion
POST /inquilino/contratos/{id}/paz-y-salvo/{documentoId}/responder-anulacion
GET, POST /contratos/{id}/acuerdos
POST /contratos/{id}/acuerdos/vista-previa
POST /contratos/{id}/acuerdos/{acuerdoId}/aceptar
POST /contratos/{id}/acuerdos/{acuerdoId}/no-aceptar
POST /contratos/{id}/acuerdos/{acuerdoId}/retirar
POST /contratos/{id}/acuerdos/{acuerdoId}/terminar
POST /contratos/{id}/acuerdos/{acuerdoId}/terminar/respuesta
GET /contratos/{id}/acuerdos/{acuerdoId}/documento
GET, POST /inquilino/contratos/{id}/acuerdos
POST /inquilino/contratos/{id}/acuerdos/vista-previa
POST /inquilino/contratos/{id}/acuerdos/{acuerdoId}/aceptar
POST /inquilino/contratos/{id}/acuerdos/{acuerdoId}/no-aceptar
POST /inquilino/contratos/{id}/acuerdos/{acuerdoId}/retirar
POST /inquilino/contratos/{id}/acuerdos/{acuerdoId}/terminar
POST /inquilino/contratos/{id}/acuerdos/{acuerdoId}/terminar/respuesta
GET /inquilino/contratos/{id}/acuerdos/{acuerdoId}/documento
GET /inmuebles/{inmuebleId}/unidades/{unidadId}/historia
GET /contratos/{id}/entrega
GET /contratos/{id}/entrega/comparar
GET /contratos/{id}/entrega/actas/{actaId}
GET /contratos/{id}/entrega/actas/{actaId}/pdf
PATCH /contratos/{id}/entrega/{momento}
POST /contratos/{id}/entrega/{momento}/enviar
GET /inquilino/contratos/{id}/entrega
GET /inquilino/contratos/{id}/entrega/comparar
GET /inquilino/contratos/{id}/entrega/actas/{actaId}
GET /inquilino/contratos/{id}/entrega/actas/{actaId}/pdf
POST /inquilino/contratos/{id}/entrega/actas/{actaId}/fotos
POST /inquilino/contratos/{id}/entrega/actas/{actaId}/aceptar
GET, POST /contratos/{id}/avisos-cobro
GET, POST /contratos/{id}/soportes
POST /contratos/{id}/soportes/{soporteId}/retirar
GET, POST /inquilino/contratos/{id}/soportes
POST /inquilino/contratos/{id}/soportes/{soporteId}/retirar
GET /contratos/{id}/expediente/vista-previa
GET /contratos/{id}/expediente/pdf
GET /contratos/{id}/expediente/zip
GET /inquilino/contratos/{id}/expediente/vista-previa
GET /inquilino/contratos/{id}/expediente/pdf
GET /inquilino/contratos/{id}/expediente/zip
GET, POST /inquilino/mi-arriendo
GET, PATCH /inquilino/mi-arriendo/{id}
POST /inquilino/mi-arriendo/{id}/terminar
GET /inquilino/mi-arriendo/{id}/pdf
POST /inquilino/mi-arriendo/{id}/pagos
POST /inquilino/mi-arriendo/{id}/pagos/{pagoId}/anular
GET /inquilino/mi-arriendo/{id}/pagos/{pagoId}/foto
GET, POST /inquilino/mi-arriendo/{id}/danos
PATCH /inquilino/mi-arriendo/{id}/danos/{danoId}
POST /inquilino/mi-arriendo/{id}/danos/{danoId}/fotos
GET, POST /inquilino/mi-arriendo/{id}/fotos
DELETE /inquilino/mi-arriendo/{id}/fotos/{fotoId}
POST /inquilino/mi-arriendo/{id}/invitaciones
GET /inquilino/mi-arriendo/{id}/invitaciones/{invitacionId}
POST /inquilino/mi-arriendo/{id}/invitaciones/{invitacionId}/anular
POST /inquilino/mi-arriendo/{id}/invitaciones/{invitacionId}/respuesta
GET /invitaciones-arriendo
POST /invitaciones-arriendo/abrir
POST /invitaciones-arriendo/{id}/tomar
PATCH /solicitudes-mantenimiento/{id}
POST /contratos/{id}/arreglos
POST /solicitudes-mantenimiento/{id}/seguimientos
POST /inquilino/solicitudes/{id}/seguimientos
POST /inquilino/solicitudes/{id}/respuesta
POST /solicitudes-mantenimiento/{id}/cobros
POST /solicitudes-mantenimiento/{id}/cobros/{cobroId}/respuesta
POST /solicitudes-mantenimiento/{id}/cobros/{cobroId}/retirar
POST /solicitudes-mantenimiento/{id}/cobros/{cobroId}/quitar-descuento
POST /solicitudes-mantenimiento/{id}/cobros/{cobroId}/quitar-descuento/respuesta
GET /inquilino/solicitudes/{id}/cobros/vista-previa
POST /inquilino/solicitudes/{id}/cobros
POST /inquilino/solicitudes/{id}/cobros/{cobroId}/respuesta
POST /inquilino/solicitudes/{id}/cobros/{cobroId}/retirar
POST /inquilino/solicitudes/{id}/cobros/{cobroId}/quitar-descuento
POST /inquilino/solicitudes/{id}/cobros/{cobroId}/quitar-descuento/respuesta
```

**Códigos de error que piden algo especial**
| Código | Cuándo | Qué hacer |
|---|---|---|
| 409 `RESPONDE_LA_OTRA_PARTE` | Alguien intenta aceptar lo que propuso | No mostrar el botón a quien propuso |
| 409 `INQUILINO_SIN_CUENTA` | Acuerdo o anulación sin inquilino vinculado | Ofrecer el código de acceso |
| 409 `DEUDA_CAMBIO` | La deuda cambió desde la propuesta; trae la cuenta nueva | Mostrarla y proponer otra vez |
| 409 `PAGO_POR_REVISAR` | Hay un pago sin responder de lo que se quiere cubrir | Llevar a ese pago |
| 409 `PRIMERA_CUOTA_VENCIDA` | La primera cuota ya pasó al aceptar | Pedir otra propuesta |
| 409 `MES_EN_ACUERDO` | Se paga directo un mes cubierto; trae la cuota que toca | Llevar a esa cuota |
| 409 `CUOTA_ANTERIOR_PENDIENTE` | Falta una cuota anterior | Llevar a la anterior |
| 409 `SUPERA_EL_COBRO`, `SUPERA_LA_CUOTA`, `SUPERA_EL_COSTO` | El valor pasa de lo que falta | Proponer lo pendiente |
| 409 `ENTREGA_CAMBIO` | Hay una versión más nueva del acta | Volver a cargarla antes de aceptar |
| 409 `PROPUESTA_CAMBIO` | Cambió lo que se va a aceptar en «Mi arriendo» | Volver a mostrar la propuesta |
| 409 `NADA_POR_QUITAR` | Lo descontado es de un mes pagado o vencido | Explicar que ya no se quita |
| 409 `SALDO_CUBIERTO_POR_PAZ_Y_SALVO`, `FACTURA_CUBIERTA_POR_PAZ_Y_SALVO` | Un paz y salvo vigente lo impide | Ofrecer pedir la anulación |
| 409 `PAZ_Y_SALVO_NO_PROCEDE` | Motivos nuevos: `OTROS_COBROS_PENDIENTES` y `ACUERDO_VIGENTE` | Decir el motivo |
| 429 `DEMASIADOS_EXPEDIENTES` | Más de 5 en una hora | La vista previa dice cuántos quedan |

**Casos especiales**
- **Mora:** leer `en_mora` de cada mes, no `estado`. Un mes en acuerdo sigue en `VENCIDO`, con `en_acuerdo: true`.
- **Cuánto pagar:** usar `aPagarCentavos`, que es canon menos `descuentoCentavos`. Con el canon completo se paga de más.
- **Conceptos de un pago:** `ARREGLO` va con `cobro_arreglo_id` y `CUOTA_ACUERDO` con `cuota_id`. No mostrar `periodo` en ellos: no es el mes que pagan.
- **Aceptar un acuerdo:** pide `{ "entiendo": true }`.
- **Aceptar «Mi arriendo»:** pide la `huella` de la propuesta que se vio.
- **`Idempotency-Key`:** la aceptan los enlaces de pago, las fotos de la ficha, los arreglos anotados, los soportes y lo que se anota en «Mi arriendo». Un enlace repetido vuelve con `url: null`: ofrecer anularlo y crear otro.
- **Proponer un acuerdo:** no usa esa clave. Repetirlo da 409, porque solo cabe uno propuesto.
- **Direcciones que se muestran una vez:** la de una invitación, igual que la de un enlace.
- **Avisos de cobro:** decir «abriste el mensaje», nunca «lo enviaste».
- **«Mi arriendo»:** un mes sin anotar es `SIN_ANOTAR`. No escribir «debes» ni «confirmado».
- **Quien arrienda y el arreglo:** nombre y teléfono de quien arregló solo llegan a quien arrienda.
- **Pendientes:** `que` dice qué se espera (`PROPUESTA`, `QUITAR_DESCUENTO` o `TERMINAR`). Una invitación tomada se busca en `GET /inquilino/mi-arriendo`.
- **26 avisos nuevos** en `TipoAlerta`: la app necesita a dónde lleva cada uno.
- **Política al registrarse:** `acepta_politica` y `politica_version` son opcionales y van juntos.
