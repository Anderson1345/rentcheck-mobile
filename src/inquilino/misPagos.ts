// «Mis pagos»: lo que dice la cabecera. Puro. Los estados de cada mes salen del estado de cuenta; aquí solo se cuentan y
// se escriben. Cuánta plata es va en cada mes y al pagar.
import type { EstadoContratoApi, PeriodoCuenta } from '../api/contratos';
import type { PuntualidadPanel } from '../api/inquilino';
import { conMayuscula, deudaDelContrato, enumerar, mesDelPeriodo } from '../pagos/presentacion';
import { formatearFechaLarga } from '../utilidades/fechas';

/** Con más meses que estos, solo se dice cuántos son. */
const MESES_NOMBRADOS = 4;

interface Datos {
  estadoContrato: EstadoContratoApi;
  fechaInicio: string;
  periodos: readonly PeriodoCuenta[];
  /** Día de Bogotá ("2026-12-02"): un mes de otro año se nombra con su año. */
  hoy: string;
  /** Cómo va el acuerdo de pago, si hay uno. */
  acuerdo?: { texto: string; vencida: boolean } | null;
}

export function titularDeMisPagos({ estadoContrato, fechaInicio, periodos, hoy, acuerdo }: Datos): {
  titulo: string;
  bajada?: string;
} {
  if (estadoContrato === 'PROGRAMADO') {
    return {
      titulo: `Tu contrato empieza el ${formatearFechaLarga(fechaInicio)}`,
      bajada: 'Todavía no hay cobros',
    };
  }
  if (periodos.length === 0) return { titulo: 'Todavía no hay cobros' };

  const nombre = (p: PeriodoCuenta) => {
    const anio = p.periodo.slice(0, 4);
    return `${mesDelPeriodo(p.periodo)}${anio === hoy.slice(0, 4) ? '' : ` de ${anio}`}`;
  };
  const nombres = (lista: readonly PeriodoCuenta[]) => conMayuscula(enumerar(lista.map(nombre)));
  const { periodos: deuda } = deudaDelContrato(periodos);
  if (deuda.length === 1) {
    return {
      titulo:
        deuda[0].estado === 'PARCIAL'
          ? `Te falta una parte de ${nombre(deuda[0])}`
          : `Debes ${nombre(deuda[0])}`,
      bajada: 'Toca el mes para pagarlo',
    };
  }
  if (deuda.length > 1) {
    return {
      titulo: `Debes ${deuda.length} meses`,
      bajada: deuda.length <= MESES_NOMBRADOS ? nombres(deuda) : 'Toca un mes para pagarlo',
    };
  }
  if (acuerdo) return { titulo: acuerdo.texto };
  const revision = [...periodos]
    .sort((a, b) => a.periodo.localeCompare(b.periodo))
    .filter((p) => p.estado === 'EN_REVISION');
  return {
    titulo: 'Vas al día',
    bajada:
      revision.length > 0
        ? `${nombres(revision)} ${revision.length === 1 ? 'está' : 'están'} por revisar`
        : periodos.some((p) => p.estado === 'PAGADO')
          ? 'Toca un mes para ver su recibo'
          : 'Toca un mes para ver cómo va',
  };
}

/** La puntualidad que calcula el servidor; `null` si no hay nada bueno que contar. */
export function textoPuntualidad(puntualidad: PuntualidadPanel | null | undefined): string | null {
  if (!puntualidad || puntualidad.total <= 0 || puntualidad.a_tiempo <= 0) return null;
  const { a_tiempo, total } = puntualidad;
  const cuantos = a_tiempo === total ? String(total) : `${a_tiempo} de ${total}`;
  return `Has pagado ${cuantos} ${total === 1 ? 'mes' : 'meses'} a tiempo`;
}
