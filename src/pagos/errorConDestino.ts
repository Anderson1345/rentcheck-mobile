// Un error de plata que nombra otra cosa (un pago, una cuota) lleva a ella: qué botón y a dónde. Lo que trae `detalles`
// lo decide el servidor; si no viene, solo queda el mensaje.
import type { Href } from 'expo-router';

import { ErrorApi } from '../api/cliente';
import { detalleDeError, esCodigo } from '../api/errores';
import type { RolDePago } from '../api/pagos';

export interface SalidaDeError {
  titulo: string;
  ruta: Href;
}

const h = (pathname: string, params: Record<string, string>) =>
  ({ pathname, params }) as unknown as Href;

/** Pagar o anotar lo que no es el arriendo de un mes: la parte de un arreglo o una cuota. */
export const rutaPagarAparte = (
  rol: RolDePago,
  contratoId: string,
  que: { cobroId: string } | { cuotaId: string },
): Href =>
  rol === 'arrendador'
    ? h('/me-pago', { contratoId, ...que })
    : h('/mi-contrato/[id]/abonar', { id: contratoId, ...que });

/**
 * Lo que un código dice mejor aquí que en el texto de siempre (`null`). Un pago por revisar lo responde quien arrienda, y
 * quien vive ahí solo puede esperar. Unas cuotas no sirven por varias razones, y cuál es la sabe el servidor.
 */
export function textoSegunQuien(error: unknown, rol: RolDePago): string | null {
  if (esCodigo(error, 'PAGO_POR_REVISAR')) {
    return rol === 'arrendador'
      ? 'Hay un pago por revisar de algo de esto. Respóndelo primero.'
      : 'Hay un pago por revisar de algo de esto. Cuando lo respondan, inténtalo otra vez.';
  }
  if (error instanceof ErrorApi && esCodigo(error, 'CUOTAS_INVALIDAS')) return error.mensaje || null;
  return null;
}

export function destinoDeError(
  error: unknown,
  rol: RolDePago,
  contratoId: string,
): SalidaDeError | null {
  const pagoId = detalleDeError(error, 'pago_id');
  if (pagoId && esCodigo(error, 'PAGO_POR_REVISAR')) {
    return rol === 'arrendador'
      ? { titulo: 'Revisar ese pago', ruta: h('/pago/[id]', { id: pagoId }) }
      : { titulo: 'Ver ese pago', ruta: h('/enviado/[id]', { id: pagoId, contratoId }) };
  }
  if (esCodigo(error, 'MES_EN_ACUERDO', 'CUOTA_ANTERIOR_PENDIENTE')) {
    const cuotaId = detalleDeError(error, 'cuota_id');
    // Sin la cuota en `detalles`, al menos se llega al acuerdo.
    return cuotaId
      ? { titulo: 'Ir a esa cuota', ruta: rutaPagarAparte(rol, contratoId, { cuotaId }) }
      : {
          titulo: 'Ver el acuerdo',
          ruta: h(`/${rol === 'arrendador' ? 'contrato' : 'mi-contrato'}/[id]/acuerdo`, {
            id: contratoId,
          }),
        };
  }
  // La cuota ya no se paga así, o el saldo de antes se está pagando en un acuerdo.
  if (esCodigo(error, 'SIN_CUOTA_POR_PAGAR', 'ACUERDO_VIGENTE')) {
    const acuerdoId = detalleDeError(error, 'acuerdo_id');
    return {
      titulo: 'Ver el acuerdo',
      ruta: h(`/${rol === 'arrendador' ? 'contrato' : 'mi-contrato'}/[id]/acuerdo`, {
        id: contratoId,
        ...(acuerdoId ? { acuerdoId } : {}),
      }),
    };
  }
  // Un recibo que se reparte es de varios arriendos: no se sabe cuál.
  if (
    contratoId &&
    esCodigo(
      error,
      'SALDO_CUBIERTO_POR_PAZ_Y_SALVO',
      'FACTURA_CUBIERTA_POR_PAZ_Y_SALVO',
      'PAGO_CUBIERTO_POR_PAZ_Y_SALVO',
    )
  ) {
    // Lo pide quien arrienda; quien vive ahí solo lo puede mirar.
    return rol === 'arrendador'
      ? { titulo: 'Pedir que se anule el paz y salvo', ruta: h('/contrato/[id]/paz-y-salvo', { id: contratoId }) }
      : { titulo: 'Ver el paz y salvo', ruta: h('/mi-contrato/[id]/paz-y-salvo', { id: contratoId }) };
  }
  if (rol === 'arrendador' && esCodigo(error, 'INQUILINO_SIN_CUENTA')) {
    return { titulo: 'Darle su código', ruta: h('/contrato/[id]/acceso', { id: contratoId }) };
  }
  return null;
}
