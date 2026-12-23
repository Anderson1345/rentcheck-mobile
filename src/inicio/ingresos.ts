// Ingresos v5: «3 meses» y «6 meses» son los meses de la tendencia del Panel (cruza de año y sus ceros son
// del servidor); «Año AAAA» son los de `anio.meses`. No se inventan meses y el título dice el rango que se ve.
import type { InmueblePanel, PanelArrendador } from '../api/panel';
import { type MesIngreso, serieDeIngresos, ventanaDeIngresos } from '../panel/ingresos';
import { etiquetaMesCorto, textoVariacion } from '../panel/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';

/** Los meses que trae el servidor para el año, del más antiguo al más nuevo. */
export function mesesDelAnio(panel: PanelArrendador): MesIngreso[] {
  return panel.anio.meses
    .map((m) => ({
      mes: m.mes,
      ingresosCentavos: m.actual_centavos,
      anteriorCentavos: m.anterior_centavos,
      enCurso: m.mes === panel.mes,
    }))
    .sort((a, b) => a.mes.localeCompare(b.mes));
}

/** Los últimos 3 o 6 meses, o el año en curso. */
export type RangoIngresos = 3 | 6 | 'anio';

/**
 * Para 3 y 6 meses mandan los meses de `tendencia` (los últimos 6 que da el servidor); si `anio.meses` tiene
 * alguno, se usa ese, que trae además el del año anterior.
 */
export function mesesDelRango(panel: PanelArrendador, rango: RangoIngresos): MesIngreso[] {
  if (rango === 'anio') return mesesDelAnio(panel);
  const deLaTendencia = new Set(panel.tendencia.map((t) => t.mes));
  const serie = serieDeIngresos(panel).filter((m) => deLaTendencia.has(m.mes));
  return ventanaDeIngresos(serie, rango);
}

/** «ene – mar 2026», «mar 2026» o «nov 2025 – ene 2026». */
export function tituloDelRango(meses: readonly MesIngreso[]): string {
  if (meses.length === 0) return '';
  const desde = meses[0].mes;
  const hasta = meses[meses.length - 1].mes;
  const fin = `${etiquetaMesCorto(hasta)} ${hasta.slice(0, 4)}`;
  if (desde === hasta) return fin;
  const inicio = etiquetaMesCorto(desde);
  return desde.slice(0, 4) === hasta.slice(0, 4)
    ? `${inicio} – ${fin}`
    : `${inicio} ${desde.slice(0, 4)} – ${fin}`;
}

/** La variación y el total del mismo tramo del año anterior, como los da el servidor. */
export function textoComparacion(anio: PanelArrendador['anio']): string {
  const anterior = anio.anio - 1;
  const variacion = textoVariacion(anio.variacion_porcentual);
  if (!variacion) return `Sin dato para comparar con ${anterior}`;
  return `${variacion.texto} frente a ${centavosAPesosTexto(anio.total_anterior_centavos)} del mismo tramo de ${anterior}`;
}

/** Totales por inmueble para los meses visibles; si cruzan de año se conserva el total anual. */
export function ingresosPorInmueble(
  anio: number,
  meses: readonly MesIngreso[],
  inmuebles: readonly InmueblePanel[],
) {
  const delAnio = meses.length > 0 && meses.every((m) => m.mes.startsWith(`${anio}-`));
  const rango = new Set(meses.map((m) => m.mes));
  return {
    titulo: delAnio ? tituloDelRango(meses) : `En ${anio}`,
    filas: inmuebles.map((inmueble) => ({
      inmueble,
      centavos: delAnio
        ? inmueble.meses.reduce(
            (total, mes) => total + (rango.has(mes.mes) ? mes.ingresos_centavos : 0),
            0,
          )
        : inmueble.ingresos_anio_centavos,
    })),
  };
}
