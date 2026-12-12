// Presentación de inmuebles y unidades (RD3-1): agrupa lo que ya entrega el servidor (inmuebles, Panel y
// contratos) para dibujar la lista y la fachada. No calcula reglas de negocio: el estado de cada unidad
// (al día, en mora, programada, libre) lo da el Panel.

import type { UnidadInmueble, Inmueble } from '../api/inmuebles';
import type { ContratoResumen } from '../api/contratos';
import type { EstadoOcupacionUnidad, PanelArrendador } from '../api/panel';
import type { EstadoVentana } from '../componentes/v2/Ventana';
import { esActivo } from '../contratos/lectura';
import { textoUnidades } from './etiquetas';

type MorosoPanel = PanelArrendador['morosos'][number];

export type FiltroInmuebles = 'TODOS' | 'PENDIENTES' | 'LIBRES';

export interface UnidadConEstado {
  unidad: UnidadInmueble;
  /** Estado de ocupación según el Panel; null sin Panel o si la unidad no aparece. */
  estado: EstadoOcupacionUnidad | null;
}

/** El glifo de ventana de una unidad: ámbar al día, ladrillo en mora, contorno tenue si está libre o no se sabe. */
export function ventanaOcupacionV5(estado: EstadoOcupacionUnidad | null): EstadoVentana | null {
  if (estado === 'EN_MORA') return 'mora';
  if (estado === 'AL_DIA') return 'pagado';
  if (estado === 'PROGRAMADA') return 'sinReportar';
  if (estado === 'LIBRE') return 'fuera';
  return null;
}

export function estadoInmuebleV5(lista: readonly UnidadConEstado[]) {
  const mora = enMoraDe(lista);
  const libres = cuenta(lista, 'LIBRE');
  if (mora > 0) {
    const texto = `${mora} con saldo vencido`;
    return {
      texto: libres ? `${texto} · ${libres} ${plural(libres, 'libre', 'libres')}` : texto,
      alerta: true,
    };
  }
  if (lista.some((u) => u.estado === null || u.estado === 'PROGRAMADA')) return null;
  return { texto: cuenta(lista, 'AL_DIA') > 0 ? 'Al día' : 'Sin contratos', alerta: false };
}

export function ventanaDeEstado(estado: EstadoOcupacionUnidad | null): EstadoVentana {
  if (estado === 'AL_DIA') return 'pagado';
  if (estado === 'EN_MORA') return 'mora';
  return 'libre';
}

export const TEXTO_ESTADO: Record<EstadoOcupacionUnidad, string> = {
  AL_DIA: 'Al día',
  EN_MORA: 'En mora',
  PROGRAMADA: 'Programada',
  LIBRE: 'Libre',
};

/** Las unidades de un inmueble con su estado del Panel. */
export function unidadesConEstado(
  inmueble: Pick<Inmueble, 'unidades'>,
  panel: PanelArrendador | undefined,
): UnidadConEstado[] {
  const estados = new Map(
    (panel?.ocupacion.unidades_detalle ?? []).map((u) => [u.unidad_id, u.estado] as const),
  );
  return inmueble.unidades.map((unidad) => ({ unidad, estado: estados.get(unidad.id) ?? null }));
}

const cuenta = (lista: readonly UnidadConEstado[], ...estados: EstadoOcupacionUnidad[]) =>
  lista.filter((u) => u.estado !== null && estados.includes(u.estado)).length;

/** Unidades en mora de una lista (para «1 en mora»). */
export const enMoraDe = (lista: readonly UnidadConEstado[]) => cuenta(lista, 'EN_MORA');
/** Unidades sin contrato activo (libres o solo con uno programado). */
export const libresDe = (lista: readonly UnidadConEstado[]) => cuenta(lista, 'LIBRE', 'PROGRAMADA');

/**
 * La línea de estado bajo cada inmueble en la lista: «1 en mora», «Al día · 2 ocupadas», «Libre» o, sin
 * Panel, nada. `alerta` marca el único caso que va en ladrillo (la mora).
 */
export function lineaDeEstadoInmueble(lista: readonly UnidadConEstado[]): {
  texto: string;
  alerta: boolean;
} | null {
  if (lista.length === 0 || lista.every((u) => u.estado === null)) return null;
  const mora = enMoraDe(lista);
  if (mora > 0) return { texto: `${mora} en mora`, alerta: true };
  const ocupadas = cuenta(lista, 'AL_DIA');
  if (ocupadas > 0) {
    return { texto: `Al día · ${ocupadas} ${ocupadas === 1 ? 'ocupada' : 'ocupadas'}`, alerta: false };
  }
  return { texto: 'Libre', alerta: false };
}

/** Con pendientes: hoy el Panel solo dice por unidad si está en mora; esa es la pendiente que se puede nombrar. */
export function tienePendientes(lista: readonly UnidadConEstado[]): boolean {
  return enMoraDe(lista) > 0;
}

export function filtrarInmuebles(
  inmuebles: readonly Inmueble[],
  panel: PanelArrendador | undefined,
  filtro: FiltroInmuebles,
): Inmueble[] {
  if (filtro === 'TODOS') return [...inmuebles];
  return inmuebles.filter((i) => {
    const lista = unidadesConEstado(i, panel);
    return filtro === 'PENDIENTES' ? tienePendientes(lista) : libresDe(lista) > 0;
  });
}

export function conteosDeFiltros(
  inmuebles: readonly Inmueble[],
  panel: PanelArrendador | undefined,
): Record<FiltroInmuebles, number> {
  return {
    TODOS: inmuebles.length,
    PENDIENTES: filtrarInmuebles(inmuebles, panel, 'PENDIENTES').length,
    LIBRES: filtrarInmuebles(inmuebles, panel, 'LIBRES').length,
  };
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/** «3 inmuebles · 8 unidades · 1 libre» (sin Panel, sin la parte de libres). */
export function resumenDeLista(
  inmuebles: readonly Inmueble[],
  panel: PanelArrendador | undefined,
): string {
  const unidades = inmuebles.reduce((suma, i) => suma + i.unidades.length, 0);
  const partes = [
    `${inmuebles.length} ${plural(inmuebles.length, 'inmueble', 'inmuebles')}`,
    textoUnidades(unidades),
  ];
  if (panel) {
    const libres = inmuebles.reduce((s, i) => s + libresDe(unidadesConEstado(i, panel)), 0);
    partes.push(`${libres} ${plural(libres, 'libre', 'libres')}`);
  }
  return partes.join(' · ');
}

/** «Ciudad · 3 unidades» (la dirección es el título de la fila). */
export function subtituloDeInmueble(inmueble: Inmueble): string {
  return `${inmueble.ciudad} · ${textoUnidades(inmueble.unidades.length)}`;
}

/**
 * Lo que lee el lector de pantalla de una fachada: «Calle 45: 3 al día, 1 en mora, 1 libre». Solo cuenta
 * los estados que hay. Sin Panel, solo el número de unidades.
 */
export function descripcionDeFachada(direccion: string, lista: readonly UnidadConEstado[]): string {
  if (lista.every((u) => u.estado === null)) {
    return `${direccion}: ${textoUnidades(lista.length)}`;
  }
  const orden: EstadoOcupacionUnidad[] = ['AL_DIA', 'EN_MORA', 'PROGRAMADA', 'LIBRE'];
  const partes = orden
    .map((e) => ({ e, n: cuenta(lista, e) }))
    .filter(({ n }) => n > 0)
    .map(({ e, n }) => `${n} ${TEXTO_ESTADO[e].toLowerCase()}`);
  return `${direccion}: ${partes.join(', ')}`;
}

/**
 * Etiqueta corta de la ventana: el número del nombre («Apto 301» → «301»); si no hay número, las iniciales
 * («Unidad principal» → «UP»), máximo tres caracteres.
 */
export function etiquetaCortaDeUnidad(nombre: string): string {
  const numero = /(\d+[A-Za-z]?)\s*$/.exec(nombre.trim());
  if (numero) return numero[1].slice(0, 4).toUpperCase();
  const iniciales = nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.charAt(0))
    .join('')
    .slice(0, 3)
    .toUpperCase();
  return iniciales || '·';
}

/** Desde cuántas unidades un inmueble se dibuja como edificio; por debajo, como casa. */
export const UNIDADES_DE_EDIFICIO = 3;

/** El contrato vivo de una unidad: el activo o, si no hay, el programado. */
export function contratoDeUnidad(
  contratos: readonly ContratoResumen[] | undefined,
  unidadId: string,
): ContratoResumen | null {
  if (!contratos) return null;
  const deLaUnidad = contratos.filter((c) => c.unidad_id === unidadId);
  return (
    deLaUnidad.find(esActivo) ?? deLaUnidad.find((c) => c.estado === 'PROGRAMADO') ?? null
  );
}

/** El registro de mora de una unidad (el Panel lista los contratos que deben). */
export function morosoDeUnidad(
  panel: PanelArrendador | undefined,
  unidadId: string,
): MorosoPanel | null {
  return panel?.morosos.find((m) => m.unidad.id === unidadId) ?? null;
}
