// Ingresos v5: el rango se arma solo con los meses de `anio.meses` (no se completan con ceros ni con
// otras listas) y el título dice el rango que de verdad se ve.
import type { PanelArrendador } from '../api/panel';
import type { MesIngreso } from '../panel/ingresos';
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
