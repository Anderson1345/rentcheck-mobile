import type { PeriodoCuenta } from '../api/contratos';
import { deudaDelContrato } from '../pagos/presentacion';

export function resumenPeriodosUnidad(periodos: readonly PeriodoCuenta[]) {
  const ordenados = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const { periodos: vencidos, totalCentavos } = deudaDelContrato(ordenados);
  return {
    vencidos,
    saldoCentavos: totalCentavos,
    proximo: ordenados.find((p) => p.estado === 'PENDIENTE' || p.estado === 'EN_REVISION'),
  };
}
