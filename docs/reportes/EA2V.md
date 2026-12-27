# EA2-V — La app contra el servidor de verdad: reporte

> En curso. Las secciones a, c, d, f y g se completan al unir lo de los dos agentes.

## e. Peticiones por pantalla, antes y después
Medido con el mismo paseo y el mismo servidor: primero con la app de `claude/ea2-etapa-4` y después con esta. Cada pantalla se abre desde el Inicio, con lo del Inicio en memoria.

| Pantalla | Antes | Ahora | Qué cambió |
|---|---|---|---|
| Inicio de quien arrienda | 4 | 3 | Los inmuebles solo se piden si todavía no hay ninguna unidad |
| Un mes que ya terminó (y su cierre) | 6 | 4 | Los pagos se piden una vez y de ahí salen los recibos |
| El saldo de antes | 6 | 4 | Los pagos se piden una vez, no tres |
| Una unidad ocupada | 6 | 4 | Pagos y arreglos no se piden si el Inicio ya dijo que no hay |
| Responder un reclamo | 5 | 3 | Un recibo ya repartido trae su factura; la regla, solo al cambiar algo |
| Repartir un recibo | 5 | 3 | Lo mismo |
| Repartir uno por primera vez | 5 | 4 | La regla, solo al cambiar algo |
| Un recibo repartido, su pago, su anulación y cada parte | 3 | 2 | Ya no se pide la lista de recibos |
| Inmuebles, contratos, arreglos, documentos, qué hacer, contrato nuevo y uno que ya existe | 1 a 3 | 2 a 4 | Una más: los inmuebles ya no llegan desde el Inicio |

De las 211 direcciones, 8 pedían más de cuatro; ahora una. Ninguna pide lo mismo dos veces.
**La que queda:** «Cómo se reparte» (`/inmueble/[id]/regla`) pide 5 con dos unidades y una más por cada unidad: el servidor solo da los servicios de a una (sección d).
