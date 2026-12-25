// Inicio del inquilino (RD5-7): de qué mes se habla primero. Puro. Los estados de período salen del
// estado de cuenta y los de los pagos, del servidor: aquí solo se elige y se traduce.

import type { EstadoContratoApi, PeriodoCuenta } from '../api/contratos';
import type { PagoRespuesta } from '../api/pagos';
import { diaDePeriodo } from '../pagos/reglas';
import { centavosAPesosTexto } from '../utilidades/dinero';

export type CasoMes =
  'en_revision' | 'por_pagar' | 'vencido' | 'pagado' | 'parcial' | 'rechazado';

export interface MesQueManda {
  periodo: PeriodoCuenta;
  caso: CasoMes;
  /** El comprobante del que habla el caso (enviado, aprobado o rechazado), si lo hay. */
  pago: PagoRespuesta | null;
}

/** El período VENCIDO o PARCIAL más antiguo; si no, EN_REVISION; si no, el próximo PENDIENTE; si no,
 * el último PAGADO. */
function elegirPeriodo(periodos: readonly PeriodoCuenta[]): PeriodoCuenta | null {
  const ordenados = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  return (
    ordenados.find((p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL') ??
    ordenados.find((p) => p.estado === 'EN_REVISION') ??
    ordenados.find((p) => p.estado === 'PENDIENTE') ??
    ordenados.reverse().find((p) => p.estado === 'PAGADO') ??
    null
  );
}

/** Los pagos de un período, del más reciente al más antiguo. */
export function pagosDelMes(
  pagos: readonly PagoRespuesta[],
  periodo: string,
): PagoRespuesta[] {
  const dia = diaDePeriodo(periodo);
  return pagos
    .filter((p) => diaDePeriodo(p.periodo) === dia)
    .sort((a, b) => b.creado_en.localeCompare(a.creado_en));
}

const CASO_DE_ESTADO: Record<PeriodoCuenta['estado'], CasoMes> = {
  VENCIDO: 'vencido',
  PARCIAL: 'parcial',
  EN_REVISION: 'en_revision',
  PENDIENTE: 'por_pagar',
  PAGADO: 'pagado',
};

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
  if (
    ultimo?.estado === 'RECHAZADO' &&
    periodo.estado !== 'EN_REVISION' &&
    periodo.estado !== 'PAGADO'
  ) {
    return { periodo, caso: 'rechazado', pago: ultimo };
  }
  const caso = CASO_DE_ESTADO[periodo.estado] ?? 'por_pagar';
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
