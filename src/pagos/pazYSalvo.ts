// Paz y salvo (N1-A): el texto de cada 409 PAZ_Y_SALVO_NO_PROCEDE. El servidor decide si procede y por
// qué; el motivo viene en `error.detalles.motivo` (NO en la raíz del error). La app solo lo traduce.

import { ErrorApi } from '../api/cliente';
import { mensajeDeError } from '../api/errores';
import type { VistaPreviaPazYSalvo } from '../api/recibos';
import { centavosAPesosTexto } from '../utilidades/dinero';

export type MotivoPazYSalvo = NonNullable<VistaPreviaPazYSalvo['motivo']>;

export const MENSAJE_PAZ_Y_SALVO_GENERAL = 'No se puede emitir el paz y salvo por ahora.';

const CONOCIDOS: Record<MotivoPazYSalvo, true> = {
  DEUDA_VENCIDA: true,
  PAGO_EN_REVISION: true,
  ESTADO_CONTRATO: true,
  DESACUERDO_ABIERTO: true,
  SALDO_ANTERIOR_PENDIENTE: true,
  PARTES_SIN_DAR: true,
  ACUERDO_VIGENTE: true,
  OTROS_COBROS_PENDIENTES: true,
};
const MOTIVOS: readonly string[] = Object.keys(CONOCIDOS);

function comoObjeto(detalles: unknown): Record<string, unknown> | null {
  return typeof detalles === 'object' && detalles !== null
    ? (detalles as Record<string, unknown>)
    : null;
}

/** El motivo que manda el servidor en `detalles`, o null si falta o no se conoce. */
export function motivoPazYSalvo(detalles: unknown): MotivoPazYSalvo | null {
  const motivo = comoObjeto(detalles)?.motivo;
  return typeof motivo === 'string' && MOTIVOS.includes(motivo) ? (motivo as MotivoPazYSalvo) : null;
}

/** "No se puede emitir: hay 2 períodos vencidos por $ 3.000.000." (cifras del servidor, en centavos). */
function mensajeDeuda(detalles: unknown): string {
  const datos = comoObjeto(detalles);
  const cantidad = datos?.cantidad;
  const total = datos?.total_pendiente_centavos;
  if (
    typeof cantidad !== 'number' ||
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    typeof total !== 'number' ||
    !Number.isSafeInteger(total)
  ) {
    return 'No se puede emitir: el inquilino tiene períodos vencidos.';
  }
  const periodos = cantidad === 1 ? '1 período vencido' : `${cantidad} períodos vencidos`;
  return `No se puede emitir: hay ${periodos} por ${centavosAPesosTexto(total)}.`;
}

/** Texto en español del 409 según `detalles`; sin detalles o con un motivo desconocido, uno general. */
export function mensajePazYSalvoNoProcede(detalles: unknown): string {
  switch (motivoPazYSalvo(detalles)) {
    case 'DEUDA_VENCIDA':
      return mensajeDeuda(detalles);
    case 'PAGO_EN_REVISION':
      return 'Primero revisa el comprobante pendiente.';
    case 'ESTADO_CONTRATO':
      return 'Este contrato no admite paz y salvo en su estado actual.';
    case 'DESACUERDO_ABIERTO':
      return 'Hay un desacuerdo abierto. Primero hay que aclararlo.';
    case 'SALDO_ANTERIOR_PENDIENTE':
      return 'Todavía queda saldo de antes por pagar.';
    case 'ACUERDO_VIGENTE':
      return 'Hay un acuerdo de pago vigente. Sale cuando se paguen sus cuotas.';
    case 'OTROS_COBROS_PENDIENTES':
      return 'Falta pagar la parte de un arreglo.';
    case 'PARTES_SIN_DAR':
      return 'Falta dar o confirmar la parte de algún recibo.';
    default:
      return MENSAJE_PAZ_Y_SALVO_GENERAL;
  }
}

/** Errores de emitir un paz y salvo: el 409 por motivo, un 404 del contrato, o el diccionario general. */
export function mensajeDeErrorPazYSalvo(error: unknown): string {
  if (error instanceof ErrorApi) {
    if (error.codigo === 'PAZ_Y_SALVO_NO_PROCEDE') return mensajePazYSalvoNoProcede(error.detalles);
    if (error.status === 404) return 'Contrato no encontrado.';
  }
  return mensajeDeError(error);
}
