import type { PeriodoCuenta } from '../api/contratos';

export function resumenPeriodosUnidad(periodos: readonly PeriodoCuenta[]) {
  const ordenados = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const vencidos = ordenados.filter((p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL');
  return {
    vencidos,
    saldoCentavos: vencidos.reduce(
      (suma, p) => suma + (p.canonVigenteCentavos - p.montoAprobadoCentavos),
      0,
    ),
    proximo: ordenados.find((p) => p.estado === 'PENDIENTE' || p.estado === 'EN_REVISION'),
  };
}
