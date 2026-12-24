// Cómo se dicen las fechas, los meses y el contrato en las pantallas del inquilino (v6). Solo formato.
import type { EstadoContratoApi, PeriodoCuenta } from '../../../api/contratos';
import type { ContratoInquilinoResumen } from '../../../api/inquilino';
import { mesYAnio } from '../../../contratos/presentacion';
import { conMayuscula, mesDelPeriodo } from '../../../pagos/presentacion';
import { diaDePeriodo } from '../../../pagos/reglas';
import { diaDeNegocio, formatearFechaLarga } from '../../../utilidades/fechas';

/** "2026-10-05T00:00:00.000Z" → "5 de octubre". */
export const diaYMes = (fecha: string) =>
  formatearFechaLarga(fecha).split(' de ').slice(0, 2).join(' de ');

/** "2026-10-01T00:00:00.000Z" → "Octubre". */
export const nombreDelMes = (periodo: string) => conMayuscula(mesDelPeriodo(periodo));

/** Sin gerundios ni género: el arrendador por su primer nombre o, sin él, «tu arrendador». */
export const nombreOArrendador = (nombre: string | null | undefined) => nombre || 'tu arrendador';

const CERRADOS: readonly EstadoContratoApi[] = ['VENCIDO', 'TERMINADO_ANTICIPADAMENTE', 'CANCELADO'];
export const estaCerrado = (estado: EstadoContratoApi) => CERRADOS.includes(estado);

/** «hasta mayo de 2027», «desde febrero de 2027», «Terminó en mayo de 2026». */
export function vigenciaDelContrato(
  c: Pick<ContratoInquilinoResumen, 'estado' | 'fecha_inicio' | 'fecha_fin'>,
): string {
  switch (c.estado) {
    case 'PROGRAMADO':
      return `desde ${mesYAnio(c.fecha_inicio)}`;
    case 'VENCIDO':
      return `terminó en ${mesYAnio(c.fecha_fin)}`;
    case 'TERMINADO_ANTICIPADAMENTE':
      return 'terminó antes de tiempo';
    case 'CANCELADO':
      return 'cancelado';
    default:
      return `hasta ${mesYAnio(c.fecha_fin)}`;
  }
}

/** «Se pagaba el 5 de septiembre», «Por adelantado, se paga el 5 de noviembre»… */
export function lineaDelMes(p: PeriodoCuenta, hoy: string): string {
  const limite = diaYMes(p.fechaLimite);
  if (p.estado === 'EN_REVISION') return `Por revisar, se paga el ${limite}`;
  if (diaDePeriodo(p.periodo).slice(0, 7) > hoy.slice(0, 7)) {
    return `Por adelantado, se paga el ${limite}`;
  }
  return diaDeNegocio(p.fechaLimite) < hoy ? `Se pagaba el ${limite}` : `Se paga el ${limite}`;
}
