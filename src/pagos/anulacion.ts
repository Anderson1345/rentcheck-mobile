// Anular un pago: los motivos que admite el servidor y lo que se le exige al mensaje.
import type { CuerpoAnularPago, MotivoAnulacionPago } from '../api/pagos';

export const MAXIMO_MENSAJE_ANULACION = 200;

/** Como lo escoge quien arrienda. */
const MOTIVO: Record<MotivoAnulacionPago, string> = {
  VALOR_EQUIVOCADO: 'Me equivoqué en el valor',
  MES_EQUIVOCADO: 'Me equivoqué de mes',
  PAGO_REPETIDO: 'Estaba repetido',
  NO_SE_RECIBIO: 'La plata no me llegó',
  OTRO: 'Otro motivo',
};

export const MOTIVOS_ANULACION = (Object.keys(MOTIVO) as MotivoAnulacionPago[]).map((valor) => ({
  valor,
  etiqueta: MOTIVO[valor],
}));

/** Como lo lee cualquiera de los dos después. */
const MOTIVO_LEIDO: Record<MotivoAnulacionPago, string | null> = {
  VALOR_EQUIVOCADO: 'El valor no era ese',
  MES_EQUIVOCADO: 'Era de otro mes',
  PAGO_REPETIDO: 'Estaba repetido',
  NO_SE_RECIBIO: 'Quien arrienda dice que no le llegó la plata',
  OTRO: null,
};

/** null con «Otro motivo» (manda el mensaje) o con uno que la app no conoce. */
export const textoMotivoAnulacion = (motivo: MotivoAnulacionPago | null | undefined) =>
  motivo ? (MOTIVO_LEIDO[motivo] ?? null) : null;

export function validarAnulacion(
  motivo: MotivoAnulacionPago | null,
  mensaje: string,
): { cuerpo: CuerpoAnularPago; error?: undefined } | { error: string; cuerpo?: undefined } {
  if (motivo === null) return { error: 'Escoge por qué lo anulas.' };
  const texto = mensaje.trim();
  if (motivo === 'OTRO' && texto === '') return { error: 'Escribe por qué lo anulas.' };
  return { cuerpo: texto === '' ? { motivo } : { motivo, mensaje: texto } };
}
