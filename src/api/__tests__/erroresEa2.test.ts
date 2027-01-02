// EA2 B0: todo código que el servidor diga que responde tiene su texto. Los motivos y estados que se nombran en la misma
// frase no son códigos de error.
import openapi from '../../../docs/api/openapi.json';
import { MENSAJES_ERROR } from '../errores';

/** Se nombran en la descripción de un error, pero viajan en `detalles` o son valores de otra cosa. */
const NO_SON_CODIGOS = new Set([
  'DEUDA_VENCIDA',
  // El concepto de un pago, nombrado en la explicación.
  'CUOTA_ACUERDO',
  'PAGO_EN_REVISION',
  'ESTADO_CONTRATO',
  'DESACUERDO_ABIERTO',
  'SALDO_ANTERIOR_PENDIENTE',
  'OTROS_COBROS_PENDIENTES',
  'ACUERDO_VIGENTE',
  'PARTES_SIN_DAR',
  'SALDO_ANTERIOR',
  'EFECTIVO_NO_RECIBIDO',
  'EN_PROCESO',
  // El asistente y el lector tienen sus propios textos.
  'IA_CUOTA_AGOTADA',
  'IA_NO_DISPONIBLE',
  'IA_PROVEEDOR',
  'IA_PROVEEDOR_OCUPADO',
  'ROL_REQUERIDO',
]);

const codigos = new Set<string>();
for (const ruta of Object.values(openapi.paths) as Record<string, { responses?: Record<string, { description?: string }> }>[]) {
  for (const operacion of Object.values(ruta)) {
    for (const [status, r] of Object.entries(operacion.responses ?? {})) {
      if (Number(status) < 400) continue;
      for (const codigo of r.description?.match(/\b[A-Z]{2,}(?:_[A-Z0-9]+)+\b/g) ?? []) codigos.add(codigo);
    }
  }
}
// Los que el servidor responde y el OpenAPI no nombra: del reporte (docs/encargos/BK2-para-la-app.md) y de su código (EA2-V).
const DEL_REPORTE = [
  'MES_EN_ACUERDO',
  'CUOTA_ANTERIOR_PENDIENTE',
  'SUPERA_LA_CUOTA',
  'SALDO_CUBIERTO_POR_PAZ_Y_SALVO',
  'FACTURA_CUBIERTA_POR_PAZ_Y_SALVO',
  // También es un motivo del paz y salvo, pero al resolver el saldo de antes llega como código.
  'ACUERDO_VIGENTE',
  'COBRO_INVALIDO',
  'COSTO_MENOR_QUE_EL_COBRO',
  'CUOTA_INVALIDA',
  'SIN_CUOTA_POR_PAGAR',
];

it.each([...[...codigos].filter((c) => !NO_SON_CODIGOS.has(c)), ...DEL_REPORTE])('%s', (codigo) => {
  expect(MENSAJES_ERROR[codigo]?.length ?? 0).toBeGreaterThan(10);
});
