// Ingresos: «3 meses» y «6 meses» son los meses de la tendencia del Panel (cruza de año y sus ceros son
// del servidor); «Año AAAA» son los de `anio.meses`. No se inventan meses y el título dice el rango que se ve.
import type { InmueblePanel, PanelArrendador } from '../api/panel';
import { type MesIngreso, serieDeIngresos, ventanaDeIngresos } from '../panel/ingresos';
import { etiquetaMesCorto } from '../panel/presentacion';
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

/** Los últimos 3, 6 o 12 meses, o el año en curso. */
export type RangoIngresos = 3 | 6 | 12 | 'anio';

/** Los 12 meses seguidos del servidor, del más antiguo al actual; null si uno viejo todavía no los da. */
function ventana(panel: PanelArrendador) {
  const meses = panel.ultimos_12_meses;
  return Array.isArray(meses) && meses.length > 0 ? meses : null;
}

export const tieneDoceMeses = (panel: PanelArrendador): boolean => ventana(panel) !== null;

/** Cada inmueble con todos los meses que da el servidor: los del año y, si vienen, los 12 últimos. */
export function inmueblesConSusMeses(panel: PanelArrendador): InmueblePanel[] {
  const doce = ventana(panel);
  if (doce === null) return panel.por_inmueble;
  return panel.por_inmueble.map((inmueble) => {
    const porMes = new Map(inmueble.meses.map((m) => [m.mes, m]));
    for (const m of doce) {
      const suyo = m.por_inmueble.find((x) => x.inmueble_id === inmueble.inmueble_id);
      if (suyo) porMes.set(m.mes, { mes: m.mes, ingresos_centavos: suyo.ingresos_centavos });
    }
    return {
      ...inmueble,
      meses: [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes)),
    };
  });
}

/** ¿De todos estos meses se sabe cuánto dio cada inmueble? */
export function hayDesglose(
  panel: PanelArrendador,
  meses: readonly Pick<MesIngreso, 'mes'>[],
): boolean {
  if (delAnioDelPanel(panel, meses)) return true;
  const doce = new Set(ventana(panel)?.map((m) => m.mes));
  return meses.length > 0 && meses.every((m) => doce.has(m.mes));
}

/**
 * Con los 12 meses del servidor, los últimos de ahí. Sin ellos mandan los meses de `tendencia` (los últimos 6 que da el servidor); si `anio.meses` tiene
 * alguno, se usa ese, que trae además el del año anterior.
 */
export function mesesDelRango(panel: PanelArrendador, rango: RangoIngresos): MesIngreso[] {
  if (rango === 'anio') return mesesDelAnio(panel);
  const doce = ventana(panel);
  if (doce !== null) {
    return doce.slice(-rango).map((m) => ({
      mes: m.mes,
      ingresosCentavos: m.actual_centavos,
      anteriorCentavos: m.anterior_centavos,
      enCurso: m.mes === panel.mes,
    }));
  }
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

/** Con qué rango se abre: 12 meses. Un servidor viejo no los da: el año o, en enero, que trae un solo mes, 6 meses. */
export const rangoInicial = (panel: PanelArrendador): RangoIngresos =>
  tieneDoceMeses(panel) ? 12 : panel.mes.endsWith('-01') ? 6 : 'anio';

/** ¿Todos los meses son del año del Panel? */
export const delAnioDelPanel = (panel: PanelArrendador, meses: readonly Pick<MesIngreso, 'mes'>[]) =>
  meses.length > 0 && meses.every((m) => m.mes.startsWith(`${panel.anio.anio}-`));

/** Los mismos meses, con lo de un solo inmueble. El servidor no da el año anterior por inmueble. */
export function mesesDeInmueble(
  meses: readonly MesIngreso[],
  inmueble: InmueblePanel,
): MesIngreso[] {
  const porMes = new Map(inmueble.meses.map((m) => [m.mes, m.ingresos_centavos]));
  return meses.map((m) => ({
    ...m,
    ingresosCentavos: porMes.get(m.mes) ?? 0,
    anteriorCentavos: null,
  }));
}

/** Si en todo el año anterior no hubo ingresos no hay con qué comparar: ni marca ni diferencia. */
export function sinAnteriorVacio(panel: PanelArrendador, meses: readonly MesIngreso[]): MesIngreso[] {
  return [...panel.anio.meses, ...(ventana(panel) ?? [])].some((m) => m.anterior_centavos > 0)
    ? [...meses]
    : meses.map((m) => ({ ...m, anteriorCentavos: null }));
}

export interface Comparacion {
  /** «12 % más»: lo que va en color. */
  destacado: string;
  /** « que a esta fecha en 2025». */
  resto: string;
  sube: boolean;
}

/** Desde el triple, el porcentaje deja de decir algo («4200 % más» contra un año casi vacío). */
const MAXIMO_PORCENTAJE = 200;

/**
 * El año frente al mismo tramo del anterior, con el porcentaje que calcula el servidor; null si no lo da. Si es
 * demasiado grande, la diferencia va en pesos, también con las cifras del servidor.
 */
export function comparacionDelAnio(anio: PanelArrendador['anio']): Comparacion | null {
  const { variacion_porcentual: variacion } = anio;
  if (variacion === null) return null;
  const anterior = anio.anio - 1;
  if (variacion === 0) return { destacado: 'Igual', resto: ` que a esta fecha en ${anterior}`, sube: true };
  if (variacion > MAXIMO_PORCENTAJE) {
    const diferencia = anio.total_actual_centavos - anio.total_anterior_centavos;
    return {
      destacado: `${centavosAPesosTexto(diferencia)} más`,
      resto: ` que a esta fecha en ${anterior}`,
      sube: true,
    };
  }
  return {
    destacado: `${Math.abs(variacion)} % ${variacion > 0 ? 'más' : 'menos'}`,
    resto: ` que a esta fecha en ${anterior}`,
    sube: variacion > 0,
  };
}

/** Los últimos meses frente a los mismos del año anterior. Los dos totales son del servidor; `null`: no hay con qué. */
export function comparacionDeDoceMeses(
  c: PanelArrendador['comparacion_12_meses'],
): Comparacion | null {
  if (!c) return null;
  const { actual_centavos: actual, anterior_centavos: anterior, meses } = c;
  // Se comparan los que tienen con qué, que pueden ser menos de doce: se dice cuántos.
  const que = ` que un año antes${meses >= 11 ? '' : `, en ${meses} ${meses === 1 ? 'mes' : 'meses'}`}`;
  if (actual === anterior) return { destacado: 'Igual', resto: que, sube: true };
  return {
    destacado: `${centavosAPesosTexto(Math.abs(actual - anterior))} ${actual > anterior ? 'más' : 'menos'}`,
    resto: que,
    sube: actual > anterior,
  };
}

/** Un mes ya cerrado frente al mismo mes del año anterior; null si está en curso o no hay ese dato. */
export function comparacionDelMes(m: MesIngreso): Comparacion | null {
  if (m.enCurso || m.anteriorCentavos === null) return null;
  const diferencia = m.ingresosCentavos - m.anteriorCentavos;
  if (diferencia === 0) return { destacado: 'Igual', resto: ' que hace un año', sube: true };
  return {
    destacado: `${centavosAPesosTexto(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'}`,
    resto: ' que hace un año',
    sube: diferencia > 0,
  };
}

/** El promedio de los meses ya cerrados: el que va en curso lo bajaría sin razón. Con menos de dos, o sin nada recibido, no hay. */
export function promedioDeCerrados(meses: readonly MesIngreso[]): number | null {
  const cerrados = meses.filter((m) => !m.enCurso);
  if (cerrados.length < 2 || cerrados.every((m) => m.ingresosCentavos === 0)) return null;
  return Math.round(cerrados.reduce((s, m) => s + m.ingresosCentavos, 0) / cerrados.length);
}

const MILLON = 100_000_000;

/** La mitad del eje: 0,25, 0,5, 1, 2,5, 5, 10, 25… millones, el primero que deja caber todo en dos pasos. */
export function pasoDelEje(
  meses: readonly Pick<MesIngreso, 'ingresosCentavos' | 'anteriorCentavos'>[],
): number {
  const mayor = Math.max(0, ...meses.flatMap((m) => [m.ingresosCentavos, m.anteriorCentavos ?? 0]));
  let decena = MILLON / 10;
  for (;;) {
    for (const base of [2.5, 5, 10]) if (mayor <= base * decena * 2) return base * decena;
    decena *= 10;
  }
}

/** «$10 M», «$2,5 M», «$0»: para el eje y el promedio. */
export function millonesCortos(centavos: number): string {
  const millones = centavos / MILLON;
  if (millones === 0) return '$0';
  const [entero, decimales] = String(Number(millones.toFixed(millones < 1 ? 2 : 1))).split('.');
  const conPuntos = entero.replace(/\B(?=(\d{3})+$)/g, '.');
  return `$${conPuntos}${decimales ? `,${decimales}` : ''} M`;
}

/** Totales por inmueble para los meses visibles; si de alguno no hay desglose se conserva el total anual. */
export function ingresosPorInmueble(
  anio: number,
  meses: readonly MesIngreso[],
  inmuebles: readonly InmueblePanel[],
  delAnio = meses.length > 0 && meses.every((m) => m.mes.startsWith(`${anio}-`)),
) {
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
