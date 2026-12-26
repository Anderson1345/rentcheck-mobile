# EA2 — Progreso

Estado: EN CURSO

Rama: `claude/ea2-etapa-4`, desde `feat/ea1-etapas-1-3` (`3fc8c47`).

## Fases
- [ ] B0 · Base
- [ ] B1 · Lo que la app pidió en EA1
- [ ] B2 · Un arreglo, quien arrienda
- [ ] B3 · Un arreglo, quien vive ahí, y quién paga
- [ ] B4 · Entrega aceptada
- [ ] B5 · Acuerdo de pago
- [ ] B6 · Papeles y expediente
- [ ] B7 · «Mi arriendo»
- [ ] B8 · Tomar una invitación
- [ ] B9 · Unir y comprobar
- [ ] B10 · Segunda vuelta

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
