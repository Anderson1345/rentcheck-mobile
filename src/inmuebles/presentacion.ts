// Presentación de inmuebles y unidades: agrupa lo que ya entrega el servidor (inmuebles, Panel, contratos y pagos
// por revisar) y lo dice con palabras. No calcula reglas de negocio: el estado de cada unidad lo da el Panel.

import type { ContratoResumen } from '../api/contratos';
import type { Inmueble, TipoUnidad, UnidadInmueble } from '../api/inmuebles';
import type { EstadoOcupacionUnidad, PanelArrendador } from '../api/panel';
import { textoUnidades } from './etiquetas';

export type FiltroInmuebles = 'TODOS' | 'PENDIENTES' | 'LIBRES';

export interface UnidadConEstado {
  unidad: UnidadInmueble;
  /** Estado de ocupación según el Panel; null sin Panel o si la unidad no aparece. */
  estado: EstadoOcupacionUnidad | null;
}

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

export const enMoraDe = (lista: readonly UnidadConEstado[]) => cuenta(lista, 'EN_MORA');
/** Unidades sin contrato activo (libres o solo con uno por empezar). */
export const libresDe = (lista: readonly UnidadConEstado[]) => cuenta(lista, 'LIBRE', 'PROGRAMADA');

/** Con pendientes: alguna unidad debe o mandó un pago que falta revisar. */
export function tienePendientes(
  lista: readonly UnidadConEstado[],
  porRevisar: ReadonlySet<string> = new Set(),
): boolean {
  return enMoraDe(lista) > 0 || lista.some((u) => porRevisar.has(u.unidad.id));
}

export function filtrarInmuebles(
  inmuebles: readonly Inmueble[],
  panel: PanelArrendador | undefined,
  filtro: FiltroInmuebles,
  porRevisar?: ReadonlySet<string>,
): Inmueble[] {
  if (filtro === 'TODOS') return [...inmuebles];
  return inmuebles.filter((i) => {
    const lista = unidadesConEstado(i, panel);
    return filtro === 'PENDIENTES' ? tienePendientes(lista, porRevisar) : libresDe(lista) > 0;
  });
}

export function conteosDeFiltros(
  inmuebles: readonly Inmueble[],
  panel: PanelArrendador | undefined,
  porRevisar?: ReadonlySet<string>,
): Record<FiltroInmuebles, number> {
  return {
    TODOS: inmuebles.length,
    PENDIENTES: filtrarInmuebles(inmuebles, panel, 'PENDIENTES', porRevisar).length,
    LIBRES: filtrarInmuebles(inmuebles, panel, 'LIBRES').length,
  };
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/** «3 inmuebles, 8 unidades, 1 libre». Sin Panel, o sin ninguna libre, no se nombran las libres. */
export function resumenDeLista(
  inmuebles: readonly Inmueble[],
  panel: PanelArrendador | undefined,
): string {
  const unidades = inmuebles.reduce((suma, i) => suma + i.unidades.length, 0);
  const libres = inmuebles.reduce((s, i) => s + libresDe(unidadesConEstado(i, panel)), 0);
  return [
    `${inmuebles.length} ${plural(inmuebles.length, 'inmueble', 'inmuebles')}`,
    textoUnidades(unidades),
    libres > 0 ? `${libres} ${plural(libres, 'libre', 'libres')}` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

const TIPO_EN_FRASE: Record<TipoUnidad, string> = {
  APARTAMENTO: 'apartamento',
  CASA: 'casa',
  LOCAL: 'local',
  PARQUEADERO: 'parqueadero',
  HABITACION: 'habitación',
};

/** «Bogotá, 5 unidades»; con una sola, qué es: «Medellín, casa». */
export function subtituloDeInmueble(inmueble: Pick<Inmueble, 'ciudad' | 'unidades'>): string {
  const { ciudad, unidades } = inmueble;
  if (unidades.length === 0) return `${ciudad}, sin unidades todavía`;
  return `${ciudad}, ${unidades.length === 1 ? TIPO_EN_FRASE[unidades[0].tipo] : textoUnidades(unidades.length)}`;
}

/** Una palabra de estado con su color. El color nunca va solo. */
export interface Senal {
  texto: string;
  tono: 'rojo' | 'azul' | 'verde' | 'apoyo';
}

export interface DatosSenal {
  panel: PanelArrendador | undefined;
  /** Unidades con un pago enviado que falta revisar. */
  porRevisar: ReadonlySet<string>;
  contratos?: readonly ContratoResumen[];
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
/** Una fecha de día del servidor → «enero». */
export const mesDeFecha = (fecha: string) => MESES[Number(fecha.slice(5, 7)) - 1] ?? '';

/** Lo más importante de una unidad, en este orden: debe, por revisar, libre o por empezar, al día. */
export function senalDeUnidad(
  { unidad, estado }: UnidadConEstado,
  { panel, porRevisar, contratos }: DatosSenal,
): Senal | null {
  if (estado === 'EN_MORA') {
    const meses = (panel?.morosos ?? [])
      .filter((m) => m.unidad.id === unidad.id)
      .reduce((suma, m) => suma + m.periodos, 0);
    // El Panel nombra solo a quienes más deben: sin la cantidad, no se inventa.
    return {
      texto: meses > 0 ? `Debe ${meses} ${plural(meses, 'mes', 'meses')}` : 'Atrasado',
      tono: 'rojo',
    };
  }
  if (porRevisar.has(unidad.id)) return { texto: 'Por revisar', tono: 'azul' };
  if (estado === 'PROGRAMADA') {
    const proximo = contratos?.find((c) => c.unidad_id === unidad.id && c.estado === 'PROGRAMADO');
    return {
      texto: proximo ? `Empieza en ${mesDeFecha(proximo.fecha_inicio)}` : 'Por empezar',
      tono: 'azul',
    };
  }
  if (estado === 'LIBRE') return { texto: 'Libre', tono: 'verde' };
  if (estado === 'AL_DIA') return { texto: 'Al día', tono: 'verde' };
  return null;
}

/** La etiqueta de un inmueble en la lista. Si no hay nada que atender ni nada libre, no lleva. */
export function senalDeInmueble(lista: readonly UnidadConEstado[], datos: DatosSenal): Senal | null {
  if (lista.length === 1) {
    const unica = senalDeUnidad(lista[0], datos);
    return unica?.texto === 'Al día' ? null : unica;
  }
  const atrasados = enMoraDe(lista);
  if (atrasados > 0) {
    return { texto: `${atrasados} ${plural(atrasados, 'atrasado', 'atrasados')}`, tono: 'rojo' };
  }
  if (lista.some((u) => datos.porRevisar.has(u.unidad.id))) {
    return { texto: 'Por revisar', tono: 'azul' };
  }
  const libres = cuenta(lista, 'LIBRE');
  return libres > 0
    ? { texto: `${libres} ${plural(libres, 'libre', 'libres')}`, tono: 'verde' }
    : null;
}

/** «Aquí vive Diana Pineda», según lo que sea la unidad. */
export function fraseDeQuien(unidad: Pick<UnidadInmueble, 'tipo' | 'uso_permitido'>, nombre: string) {
  if (unidad.tipo === 'PARQUEADERO') return `Lo usa ${nombre}`;
  return unidad.uso_permitido === 'COMERCIAL' ? `Aquí trabaja ${nombre}` : `Aquí vive ${nombre}`;
}

/** Por nombre, con los números en orden («Apto 2» antes de «Apto 10»). */
export const porNombre = (a: UnidadConEstado, b: UnidadConEstado) =>
  a.unidad.nombre.localeCompare(b.unidad.nombre, 'es-CO', { numeric: true });
