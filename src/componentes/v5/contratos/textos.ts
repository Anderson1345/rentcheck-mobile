// Cómo se dicen los datos de un contrato en la v5: solo da formato a lo que entrega el servidor.
import type { ContratoResumen } from '../../../api/contratos';
import { esCerrado } from '../../../contratos/lectura';
import { etiquetaMesCorto } from '../../../panel/presentacion';
import { diaDeNegocio } from '../../../utilidades/fechas';
import { ESTADOS_CONTRATO } from '../../estados';

const mesYAnioCorto = (fecha: string) => {
  const dia = diaDeNegocio(fecha);
  return `${etiquetaMesCorto(dia.slice(0, 7))} ${dia.slice(0, 4)}`;
};

/** «ene 2026 → dic 2026». */
export function textoVigencia(inicio: string, fin: string): string {
  return `${mesYAnioCorto(inicio)} → ${mesYAnioCorto(fin)}`;
}

const ESTADO_PAGO = {
  AL_DIA: 'Al día',
  EN_MORA: 'Con saldo vencido',
  PENDIENTE: 'Sin cobros todavía',
} as const;

/**
 * El estado de pago en palabras. En un contrato cerrado manda cómo terminó («Cancelado»); solo se agrega
 * el pago si quedó saldo vencido o si estaba al día: «todavía» no aplica a lo que ya no cobra.
 */
export function textoEstadoPago(c: {
  estado: ContratoResumen['estado'];
  estado_pago?: keyof typeof ESTADO_PAGO | null;
}): { texto: string; mora: boolean } {
  const pago = c.estado_pago ? ESTADO_PAGO[c.estado_pago] : null;
  const mora = c.estado_pago === 'EN_MORA';
  // PROXIMO_A_VENCER es un estado heredado: se trata como ACTIVO.
  const cierre = ESTADOS_CONTRATO[c.estado === 'PROXIMO_A_VENCER' ? 'ACTIVO' : c.estado].etiqueta;
  if (!esCerrado(c)) return { texto: pago ?? cierre, mora };
  return { texto: pago && c.estado_pago !== 'PENDIENTE' ? `${cierre} · ${pago}` : cierre, mora };
}
