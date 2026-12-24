// «Mis pagos» del inquilino (v6, pantalla 74): el titular y la frase de resumen. Puro. Los estados de período y
// los montos salen del estado de cuenta; aquí solo se cuentan, se suman y se escriben.

import type { EstadoContratoApi, PeriodoCuenta } from '../api/contratos';
import type { PuntualidadPanel } from '../api/inquilino';
import { deudaDelContrato, mesDelPeriodo } from '../pagos/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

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
      : `${mayuscula(enLista(revision.map(nombre)))} ${revision.length === 1 ? 'está' : 'están'} por revisar.`;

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

/** El titular de «Mis pagos» y lo que va debajo. La puntualidad es la que calcula el servidor. */
export function titularDeMisPagos({
  puntualidad,
  ...datos
}: DatosFrase & { puntualidad?: PuntualidadPanel | null }): { titulo: string; bajada?: string } {
  const { periodos, hoy } = datos;
  const deuda = deudaDelContrato(periodos);
  const n = deuda.periodos.length;
  if (n > 0) {
    const primero = deuda.periodos[0];
    const anio = primero.periodo.slice(0, 4);
    const mes = `${mesDelPeriodo(primero.periodo)}${anio === hoy.slice(0, 4) ? '' : ` de ${anio}`}`;
    const titulo =
      n > 1
        ? `Debes ${n} meses`
        : primero.estado === 'PARCIAL'
          ? `Te falta una parte de ${mes}`
          : `Debes ${mes}`;
    return {
      titulo,
      bajada: `Son ${centavosAPesosTexto(deuda.totalCentavos)}${n > 1 ? ' en total' : ''}`,
    };
  }
  const pagado = periodos.reduce((suma, p) => suma + p.montoAprobadoCentavos, 0);
  const bajada =
    pagado > 0 ? `Van ${centavosAPesosTexto(pagado)} en este contrato` : undefined;
  if (puntualidad && puntualidad.total > 0 && puntualidad.a_tiempo > 0) {
    const { a_tiempo, total } = puntualidad;
    const cuantos = a_tiempo === total ? String(total) : `${a_tiempo} de ${total}`;
    return { titulo: `Has pagado ${cuantos} ${total === 1 ? 'mes' : 'meses'} a tiempo`, bajada };
  }
  return { titulo: fraseDeMisPagos(datos).replace(/\.$/, ''), bajada };
}
