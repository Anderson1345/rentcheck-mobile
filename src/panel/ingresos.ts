// Ingresos y cartera (RD2): arma la serie mensual de la gráfica con lo que ya entrega el Panel. Solo
// reorganiza datos del servidor (no calcula recaudo, mora ni variaciones): une `tendencia` (los últimos 6
// meses) y `anio.meses` (de enero al mes en curso, con el mismo mes del año anterior) en una sola lista
// continua, del más antiguo al mes en curso.

import type { PanelArrendador } from '../api/panel';
import type { BarraPeriodo } from '../componentes/v2/GraficaBarrasPeriodo';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { nombreDelMes } from './presentacion';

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

/** «2026-12» → «Dic» (etiqueta de la gráfica). */
export function etiquetaMesGrafica(mes: string): string {
  const corto = nombreDelMes(mes).slice(0, 3);
  return `${corto.charAt(0).toUpperCase()}${corto.slice(1)}`;
}

/**
 * Las barras de la gráfica. Aprobado es la caja real del mes. En el mes en curso, y solo ahí, el Panel
 * también entrega lo que está en revisión y lo esperado (`recaudo`), y se dibujan como el tramo rayado y
 * el contorno; en los meses cerrados no hay ese dato y no se muestra.
 */
export function barrasDeIngresos(
  ventana: readonly MesIngreso[],
  recaudo: PanelArrendador['recaudo'],
): BarraPeriodo[] {
  return ventana.map((m) => {
    const aprobado = centavosAPesosTexto(m.ingresosCentavos);
    const conRecaudo = m.enCurso && recaudo.esperado_centavos > 0;
    return {
      clave: m.mes,
      etiqueta: etiquetaMesGrafica(m.mes),
      aprobadoCentavos: m.ingresosCentavos,
      ...(conRecaudo
        ? {
            enRevisionCentavos: recaudo.en_revision_centavos,
            esperadoCentavos: recaudo.esperado_centavos,
          }
        : {}),
      enCurso: m.enCurso,
      descripcion: `${nombreDelMes(m.mes)}: ${aprobado} aprobados${
        conRecaudo
          ? `, ${centavosAPesosTexto(recaudo.en_revision_centavos)} en revisión y ${centavosAPesosTexto(recaudo.esperado_centavos)} esperados`
          : ''
      }${m.enCurso ? ', mes en curso' : ''}`,
    };
  });
}

/** «diciembre 2026» (o «diciembre 2026 · en curso») para el título del detalle de un mes. */
export function tituloDelMes(m: MesIngreso): string {
  return `${nombreDelMes(m.mes)} ${m.mes.slice(0, 4)}${m.enCurso ? ' · en curso' : ''}`;
}
