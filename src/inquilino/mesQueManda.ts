// Inicio del inquilino (RD5-7): de qué mes se habla primero. Puro. Los estados de período salen del
// estado de cuenta y los de los pagos, del servidor: aquí solo se elige y se traduce.

import type { EstadoContratoApi, PeriodoCuenta } from '../api/contratos';
import type { PagoRespuesta } from '../api/pagos';
import { diaDePeriodo } from '../pagos/reglas';
import { estaEnAcuerdo, estaEnMora } from '../pagos/cuenta';
import { esDeUnMes, esEfectivo, situacionDe } from '../pagos/situacion';
import { centavosAPesosTexto } from '../utilidades/dinero';

export type CasoMes =
  | 'en_revision'
  | 'por_pagar'
  | 'vencido'
  | 'pagado'
  | 'parcial'
  | 'rechazado'
  /** Dijo que pagó en efectivo y falta que lo confirmen: el mes sigue sin pagar. */
  | 'por_confirmar'
  | 'en_desacuerdo'
  /** Se paga con las cuotas de un acuerdo. */
  | 'en_acuerdo';

export interface MesQueManda {
  periodo: PeriodoCuenta;
  caso: CasoMes;
  /** El comprobante del que habla el caso (enviado, aprobado o rechazado), si lo hay. */
  pago: PagoRespuesta | null;
}

/** El período en mora más antiguo; si no, EN_REVISION; si no, el próximo PENDIENTE; si no,
 * el último PAGADO. Los de un acuerdo solo si no hay más: se pagan con su cuota. */
function elegirPeriodo(periodos: readonly PeriodoCuenta[]): PeriodoCuenta | null {
  const todos = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const directos = todos.filter((p) => !estaEnAcuerdo(p));
  const ordenados = directos.length > 0 ? directos : todos;
  return (
    ordenados.find(estaEnMora) ??
    ordenados.find((p) => p.estado === 'PARCIAL') ??
    ordenados.find((p) => p.estado === 'EN_REVISION') ??
    ordenados.find((p) => p.estado === 'PENDIENTE') ??
    [...ordenados].reverse().find((p) => p.estado === 'PAGADO') ??
    ordenados.at(0) ??
    null
  );
}

/** Los pagos de un período, del más reciente al más antiguo. Lo que no es el arriendo de un mes no sale. */
export function pagosDelMes(
  pagos: readonly PagoRespuesta[],
  periodo: string,
): PagoRespuesta[] {
  const dia = diaDePeriodo(periodo);
  return pagos
    .filter((p) => diaDePeriodo(p.periodo) === dia && esDeUnMes(p))
    .sort((a, b) => b.creado_en.localeCompare(a.creado_en));
}

const CASO_DE_ESTADO: Record<PeriodoCuenta['estado'], CasoMes> = {
  VENCIDO: 'vencido',
  PARCIAL: 'parcial',
  EN_REVISION: 'en_revision',
  PENDIENTE: 'por_pagar',
  PAGADO: 'pagado',
};

/** Un mes con un abono que todavía no se vence no se debe: se dice cuánto falta y hasta cuándo. */
function casoDe(periodo: PeriodoCuenta): CasoMes {
  if (periodo.estado === 'PARCIAL' && !estaEnMora(periodo)) return 'por_pagar';
  return CASO_DE_ESTADO[periodo.estado] ?? 'por_pagar';
}

/** El pago del mes que no coincide: el último, o uno que cuenta aunque no estén de acuerdo. */
export const pagoEnDesacuerdo = (delMes: readonly PagoRespuesta[]): PagoRespuesta | null =>
  delMes.find(
    (p, i) => situacionDe(p) === 'EN_DESACUERDO' && (i === 0 || p.estado === 'APROBADO'),
  ) ?? null;

/** El efectivo que falta que confirmen. El servidor no cambia el mes hasta que lo hagan. */
export const efectivoPorConfirmar = (delMes: readonly PagoRespuesta[]): PagoRespuesta | null =>
  delMes.find((p) => p.estado === 'PENDIENTE' && esEfectivo(p)) ?? null;

/**
 * El mes que se muestra en el Inicio. El estado visible es el del período, salvo que el último pago de
 * ese mes esté RECHAZADO y el período no esté en revisión ni pagado: entonces es «rechazado» (un rechazo
 * es un estado del pago, nunca del período).
 */
export function mesQueManda(
  periodos: readonly PeriodoCuenta[],
  pagos: readonly PagoRespuesta[],
): MesQueManda | null {
  const periodo = elegirPeriodo(periodos);
  if (!periodo) return null;
  const delMes = pagosDelMes(pagos, periodo.periodo);
  const ultimo = delMes[0];
  const noCoincide = pagoEnDesacuerdo(delMes);
  if (noCoincide) return { periodo, caso: 'en_desacuerdo', pago: noCoincide };
  const porConfirmar = periodo.estado === 'PAGADO' ? null : efectivoPorConfirmar(delMes);
  if (porConfirmar) return { periodo, caso: 'por_confirmar', pago: porConfirmar };
  if (
    ultimo?.estado === 'RECHAZADO' &&
    periodo.estado !== 'EN_REVISION' &&
    periodo.estado !== 'PAGADO'
  ) {
    return { periodo, caso: 'rechazado', pago: ultimo };
  }
  if (estaEnAcuerdo(periodo) && periodo.estado !== 'PAGADO') {
    return { periodo, caso: 'en_acuerdo', pago: null };
  }
  const caso = casoDe(periodo);
  const buscado =
    caso === 'en_revision' ? 'PENDIENTE' : caso === 'pagado' ? 'APROBADO' : null;
  const pago = buscado ? (delMes.find((p) => p.estado === buscado) ?? null) : null;
  return { periodo, caso, pago };
}

/**
 * Regla 11: la llave Bre-B y los datos de recaudo solo se muestran con el contrato Activo, o cerrado con
 * períodos vencidos. Nunca con Programado ni Cancelado.
 */
export function puedeVerDatosDePago(estado: EstadoContratoApi, periodosVencidos: number): boolean {
  if (estado === 'ACTIVO') return true;
  if (estado === 'VENCIDO' || estado === 'TERMINADO_ANTICIPADAMENTE') return periodosVencidos > 0;
  return false;
}

/** Lo escrito frente a lo que falta del mes, en una frase. No dice si el pago vale: eso es del arrendador. */
export function fraseContraLoQueFalta(
  montoCentavos: number | null,
  faltaCentavos: number,
  mes: string,
): string | null {
  if (montoCentavos === null) return null;
  const diferencia = montoCentavos - faltaCentavos;
  if (diferencia === 0) return `Coincide con lo que te toca en ${mes}.`;
  return diferencia < 0
    ? `Son ${centavosAPesosTexto(-diferencia)} menos de lo que falta.`
    : `Son ${centavosAPesosTexto(diferencia)} más de lo que falta.`;
}
