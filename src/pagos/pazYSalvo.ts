// Paz y salvo (N1-A): el texto de cada 409 PAZ_Y_SALVO_NO_PROCEDE. El servidor decide si procede y por
// qué; el motivo viene en `error.detalles.motivo` (NO en la raíz del error). La app solo lo traduce.

import { ErrorApi } from '../api/cliente';
import { mensajeDeError } from '../api/errores';
import { centavosAPesosTexto } from '../utilidades/dinero';

export type MotivoPazYSalvo = 'DEUDA_VENCIDA' | 'PAGO_EN_REVISION' | 'ESTADO_CONTRATO';

export const MENSAJE_PAZ_Y_SALVO_GENERAL = 'No se puede emitir el paz y salvo por ahora.';

const MOTIVOS: readonly string[] = ['DEUDA_VENCIDA', 'PAGO_EN_REVISION', 'ESTADO_CONTRATO'];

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
