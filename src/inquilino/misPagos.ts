// «Mis pagos» del inquilino (v5, RD5-8d): la frase de resumen y las cifras. Puro. Los estados de período y
// los montos salen del estado de cuenta; aquí solo se cuentan, se suman los aprobados y se escriben.

import type { EstadoContratoApi, PeriodoCuenta } from '../api/contratos';
import type { PuntualidadPanel } from '../api/inquilino';
import { mesDelPeriodo } from '../pagos/presentacion';
import { formatearFechaLarga } from '../utilidades/fechas';
import { textoPuntualidad } from './miPanel';

interface DatosFrase {
  estadoContrato: EstadoContratoApi;
  fechaInicio: string;
  periodos: readonly PeriodoCuenta[];
  /** Día de Bogotá ("2026-12-02"): un mes de otro año se nombra con su año. */
  hoy: string;
}

/** «octubre», «octubre y noviembre», «agosto, septiembre y octubre». */
function enLista(partes: string[]): string {
  if (partes.length < 2) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** La frase bajo «Mis pagos», en segunda persona. */
export function fraseDeMisPagos({ estadoContrato, fechaInicio, periodos, hoy }: DatosFrase): string {
  if (estadoContrato === 'PROGRAMADO') {
    return `Tu contrato empieza el ${formatearFechaLarga(fechaInicio)}. Todavía no hay cobros.`;
  }
  if (periodos.length === 0) return 'Todavía no hay cobros.';

  const nombre = (p: PeriodoCuenta) => {
    const anio = p.periodo.slice(0, 4);
    const mes = mesDelPeriodo(p.periodo);
    return anio === hoy.slice(0, 4) ? mes : `${mes} de ${anio}`;
  };
  const ordenados = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  // La misma deuda que cuenta el servidor: VENCIDO o PARCIAL.
  const deuda = ordenados.filter((p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL');
  const revision = ordenados.filter((p) => p.estado === 'EN_REVISION');
  const enRevision =
    revision.length === 0
      ? null
      : `${mayuscula(enLista(revision.map(nombre)))} ${revision.length === 1 ? 'está' : 'están'} en revisión.`;

  let primera: string | null = null;
  if (deuda.length === 1 && deuda[0].estado === 'PARCIAL') {
    primera = `${mayuscula(nombre(deuda[0]))} está pagado en parte.`;
  } else if (deuda.length > 0) {
    const meses = deuda.length === 1 ? 'mes' : 'meses';
    primera = `Debes ${deuda.length} ${meses}: ${enLista(deuda.map(nombre))}.`;
  } else {
    // «Hasta» llega al último pagado sin saltarse ningún mes que no lo esté.
    const corte = ordenados.findIndex((p) => p.estado !== 'PAGADO');
    const pagados = corte === -1 ? ordenados : ordenados.slice(0, corte);
    const ultimo = pagados[pagados.length - 1];
    if (ultimo) primera = `Al día hasta ${nombre(ultimo)}.`;
  }

  return [primera, enRevision].filter(Boolean).join(' ') || 'No debes ningún mes.';
}

/** Lo aprobado de los meses del año en curso; null si el contrato no tiene ninguno. */
export function aprobadoDelAnio(
  periodos: readonly PeriodoCuenta[],
  hoy: string,
): { anio: string; centavos: number } | null {
  const anio = hoy.slice(0, 4);
  const delAnio = periodos.filter((p) => p.periodo.slice(0, 4) === anio);
  if (delAnio.length === 0) return null;
  return { anio, centavos: delAnio.reduce((suma, p) => suma + p.montoAprobadoCentavos, 0) };
}

/** La fecha límite del próximo período PENDIENTE. */
export function proximaFechaLimite(periodos: readonly PeriodoCuenta[]): string | null {
  const pendientes = periodos
    .filter((p) => p.estado === 'PENDIENTE')
    .sort((a, b) => a.periodo.localeCompare(b.periodo));
  return pendientes[0]?.fechaLimite ?? null;
}

/** «8 de 9», con la puntualidad del servidor y las mismas reglas que tenía el Inicio. */
export function puntualidadEnCifra(
  puntualidad: PuntualidadPanel | undefined | null,
): string | null {
  return puntualidad && textoPuntualidad(puntualidad) !== null
    ? `${puntualidad.a_tiempo} de ${puntualidad.total}`
    : null;
}
