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
