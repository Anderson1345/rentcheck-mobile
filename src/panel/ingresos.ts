// Ingresos y cartera (RD2): arma la serie mensual de la gráfica con lo que ya entrega el Panel. Solo
// reorganiza datos del servidor (no calcula recaudo, mora ni variaciones): une `tendencia` (los últimos 6
// meses) y `anio.meses` (de enero al mes en curso, con el mismo mes del año anterior) en una sola lista
// continua, del más antiguo al mes en curso.

import type { PanelArrendador } from '../api/panel';

export const PERIODOS_INGRESOS = [3, 6, 12] as const;
export type PeriodoIngresos = (typeof PERIODOS_INGRESOS)[number];

export interface MesIngreso {
  /** «AAAA-MM». */
  mes: string;
  /** Pagos aprobados cuya fecha reportada cae en el mes (caja real), en centavos. */
  ingresosCentavos: number;
  /** El mismo mes del año anterior; null si el servidor no lo entrega para ese mes. */
  anteriorCentavos: number | null;
  enCurso: boolean;
}

/**
 * Todos los meses de los que el servidor da ingresos, del más antiguo al mes en curso. Si un mes está en
 * `anio.meses` y en `tendencia`, manda `anio.meses` (trae además el del año anterior). Sin datos de un
 * mes no se inventa: simplemente no aparece (la lista nunca queda con huecos hacia atrás).
 */
export function serieDeIngresos(panel: PanelArrendador): MesIngreso[] {
  const porMes = new Map<string, MesIngreso>();
  for (const t of panel.tendencia) {
    porMes.set(t.mes, {
      mes: t.mes,
      ingresosCentavos: t.ingresos_centavos,
      anteriorCentavos: null,
      enCurso: t.mes === panel.mes,
    });
  }
  for (const m of panel.anio.meses) {
    porMes.set(m.mes, {
      mes: m.mes,
      ingresosCentavos: m.actual_centavos,
      anteriorCentavos: m.anterior_centavos,
      enCurso: m.mes === panel.mes,
    });
  }
  return [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}

/** Los últimos `n` meses de la serie (menos, si el servidor no da tantos). */
export function ventanaDeIngresos(serie: readonly MesIngreso[], n: number): MesIngreso[] {
  return serie.slice(Math.max(0, serie.length - n));
}
