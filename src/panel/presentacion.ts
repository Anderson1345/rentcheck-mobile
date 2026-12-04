// Presentación del Panel: solo da formato a lo que entrega el servidor (nombres de mes, plurales,
// listas para la gráfica). No calcula reglas de negocio: ni mora, ni recaudo, ni promedios.

import type { Href } from 'expo-router';

import type {
  EstadoOcupacionUnidad,
  MoraPanel,
  OcupacionPanel,
  PanelArrendador,
  PendientesPanel,
  RecaudoPanel,
  UnidadOcupacionPanel,
} from '../api/panel';
import type { NombreIcono } from '../componentes/iconos/Icono';
import type { EstadoVentana } from '../componentes/v2/Ventana';
import type { TonoEstado } from '../tema';
import { diaDeLaSemana } from '../utilidades/fechas';
import { destinoDeLista, destinosPanel } from './destinos';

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

/** Índice (0 a 11) de un mes "AAAA-MM" del servidor, o null si no tiene esa forma. */
function indiceDeMes(mes: string): number | null {
  const coincidencia = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!coincidencia) return null;
  const numero = Number(coincidencia[2]);
  return numero >= 1 && numero <= 12 ? numero - 1 : null;
}

/** "2026-10" → "octubre" (vacío si el mes no es válido: la pantalla nunca se rompe por eso). */
export function nombreDelMes(mes: string): string {
  const indice = indiceDeMes(mes);
  return indice === null ? '' : MESES[indice];
}

/** "2026-10" → "oct". */
export function etiquetaMesCorto(mes: string): string {
  const indice = indiceDeMes(mes);
  return indice === null ? '' : MESES[indice].slice(0, 3);
}

/** "2026-10" → "Octubre de 2026". */
export function mesYAnio(mes: string): string {
  const indice = indiceDeMes(mes);
  if (indice === null) return '';
  const nombre = MESES[indice];
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} de ${mes.slice(0, 4)}`;
}

/** "2026-10" → "O" (etiqueta de la gráfica del año). */
export function inicialDeMes(mes: string): string {
  const indice = indiceDeMes(mes);
  return indice === null ? '' : MESES[indice].charAt(0).toUpperCase();
}

const plural = (n: number, singular: string, plurales: string) => (n === 1 ? singular : plurales);

/** "7 de 8 unidades" ("1 de 1 unidad"). */
export function textoUnidades(ocupacion: OcupacionPanel): string {
  return `${ocupacion.ocupadas} de ${ocupacion.unidades} ${plural(ocupacion.unidades, 'unidad', 'unidades')}`;
}

/** "2 contratos · 4 períodos". */
export function textoMora(mora: MoraPanel): string {
  return `${mora.contratos} ${plural(mora.contratos, 'contrato', 'contratos')} · ${mora.periodos} ${plural(mora.periodos, 'período', 'períodos')}`;
}

export interface MosaicoParaHoy {
  clave: 'comprobantes' | 'solicitudes' | 'porVencer' | 'incrementos' | 'terminaciones';
  cantidad: number;
  texto: string;
  /** Solo en solicitudes, con urgentes: "· 2 urgentes" (tono peligro). */
  urgentes: string | null;
  icono: NombreIcono;
  tono: TonoEstado;
  destino: Href;
}

/**
 * "Para hoy" (R3-A): un mosaico por cada pendiente con conteo mayor que 0, en orden fijo. Las cifras son
 * las del servidor; aquí solo se elige el texto, el icono, el tono y a dónde lleva cada uno.
 */
export function mosaicosParaHoy(p: PendientesPanel): MosaicoParaHoy[] {
  const { total, urgentes } = p.solicitudes_abiertas;
  const todos: MosaicoParaHoy[] = [
    {
      clave: 'comprobantes',
      cantidad: p.comprobantes_por_validar,
      texto: plural(
        p.comprobantes_por_validar,
        'comprobante por validar',
        'comprobantes por validar',
      ),
      urgentes: null,
      icono: 'comprobante',
      tono: 'informacion',
      destino: destinosPanel.comprobantes(),
    },
    {
      clave: 'solicitudes',
      cantidad: total,
      texto: plural(total, 'solicitud abierta', 'solicitudes abiertas'),
      urgentes: urgentes > 0 ? `· ${urgentes} ${plural(urgentes, 'urgente', 'urgentes')}` : null,
      icono: 'mantenimiento',
      tono: 'advertencia',
      destino: destinosPanel.mantenimientos(),
    },
    {
      clave: 'porVencer',
      cantidad: p.contratos_por_vencer.cantidad,
      texto: plural(
        p.contratos_por_vencer.cantidad,
        'contrato vence en 30 días',
        'contratos vencen en 30 días',
      ),
      urgentes: null,
      icono: 'calendario',
      tono: 'advertencia',
      destino: destinoDeLista(p.contratos_por_vencer, destinosPanel.porVencer),
    },
    {
      clave: 'incrementos',
      cantidad: p.incrementos_disponibles.cantidad,
      texto: plural(
        p.incrementos_disponibles.cantidad,
        'incremento disponible',
        'incrementos disponibles',
      ),
      urgentes: null,
      icono: 'pagos',
      tono: 'programado',
      destino: destinoDeLista(p.incrementos_disponibles, destinosPanel.incremento),
    },
    {
      clave: 'terminaciones',
      cantidad: p.terminaciones_por_confirmar.cantidad,
      texto: plural(
        p.terminaciones_por_confirmar.cantidad,
        'terminación por confirmar',
        'terminaciones por confirmar',
      ),
      urgentes: null,
      icono: 'alerta',
      tono: 'peligro',
      destino: destinoDeLista(p.terminaciones_por_confirmar, destinosPanel.terminacion),
    },
  ];
  return todos.filter((m) => m.cantidad > 0);
}

/** Días de mora: peligro desde 30 días, advertencia con menos. */
export const tonoDiasMora = (dias: number): TonoEstado => (dias >= 30 ? 'peligro' : 'advertencia');

/** "1 día" / "38 días". */
export const textoDias = (dias: number) => `${dias} ${plural(dias, 'día', 'días')}`;

/** Cada valor como fracción del más alto (para el alto de las barras). Todo en cero → ceros. */
export function escalarBarras(valores: readonly number[]): number[] {
  const maximo = Math.max(0, ...valores);
  return valores.map((v) => (maximo > 0 ? v / maximo : 0));
}

/** Chip de variación del año: "+12%" (éxito, sube) o "−8%" (peligro, baja); null sin dato del servidor. */
export function textoVariacion(
  variacion: number | null,
): { texto: string; tono: TonoEstado; sube: boolean } | null {
  if (variacion === null) return null;
  return variacion >= 0
    ? { texto: `+${variacion}%`, tono: 'exito', sube: true }
    : { texto: `−${Math.abs(variacion)}%`, tono: 'peligro', sube: false };
}

export interface GrupoOcupacion {
  inmuebleId: string;
  direccion: string;
  unidades: UnidadOcupacionPanel[];
}

/** Las unidades por inmueble, en el orden en que las da el servidor (dirección y nombre). */
export function agruparPorInmueble(unidades: readonly UnidadOcupacionPanel[]): GrupoOcupacion[] {
  const grupos: GrupoOcupacion[] = [];
  for (const u of unidades) {
    let grupo = grupos.find((g) => g.inmuebleId === u.inmueble_id);
    if (!grupo) {
      grupo = { inmuebleId: u.inmueble_id, direccion: u.inmueble_direccion, unidades: [] };
      grupos.push(grupo);
    }
    grupo.unidades.push(u);
  }
  return grupos;
}

/** "unidades ocupadas · 88%" (sin porcentaje si el servidor da null). */
export const textoOcupadas = (porcentaje: number | null) =>
  porcentaje === null ? 'unidades ocupadas' : `unidades ocupadas · ${porcentaje}%`;

/** La insignia de la pestaña Pagos es el conteo de comprobantes por validar; sin Panel, no hay insignia. */
export function conteoDePagos(panel: PanelArrendador | undefined): number | undefined {
  return panel?.pendientes.comprobantes_por_validar;
}


// ---- RD2: Panel v2 «Ventanas encendidas» ----

/** «Diciembre · corte jue 3 dic»: el mes del servidor y el día del corte (`calculado_para`), en Bogotá. */
export function textoCorte(mes: string, calculadoPara: string): string {
  const nombre = nombreDelMes(mes);
  if (!nombre) return '';
  const dia = Number(calculadoPara.slice(8, 10));
  const mesCorto = nombreDelMes(calculadoPara.slice(0, 7)).slice(0, 3);
  const semana = diaDeLaSemana(calculadoPara).slice(0, 3);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} · corte ${semana} ${dia} ${mesCorto}`;
}

export interface FraccionesRecaudo {
  /** Cada una entre 0 y 1; suman 1 si hay recaudo esperado. */
  aprobado: number;
  enRevision: number;
  sinReportar: number;
}

/**
 * Qué parte de la barra de recaudo ocupa cada tramo. Solo reparte el ancho: las cifras son las del
 * servidor. Sin recaudo esperado, la barra no se dibuja (todo en cero).
 */
export function fraccionesRecaudo(r: RecaudoPanel): FraccionesRecaudo {
  if (r.esperado_centavos <= 0) return { aprobado: 0, enRevision: 0, sinReportar: 0 };
  const aprobado = Math.min(1, Math.max(0, r.aprobado_centavos / r.esperado_centavos));
  const enRevision = Math.min(1 - aprobado, Math.max(0, r.en_revision_centavos / r.esperado_centavos));
  return { aprobado, enRevision, sinReportar: Math.max(0, 1 - aprobado - enRevision) };
}

/** El glifo de ventana de una unidad según su estado (los inmuebles sin contrato activo van apagados). */
export function ventanaDeUnidad(estado: EstadoOcupacionUnidad): EstadoVentana {
  switch (estado) {
    case 'AL_DIA':
      return 'pagado';
    case 'EN_MORA':
      return 'mora';
    default:
      return 'libre';
  }
}

export const ETIQUETA_ESTADO_UNIDAD: Record<EstadoOcupacionUnidad, string> = {
  AL_DIA: 'al día',
  EN_MORA: 'en mora',
  PROGRAMADA: 'programada',
  LIBRE: 'libre',
};

/**
 * Lo que lee el lector de pantalla de un edificio o casa: «Calle 45: 3 al día, 1 en mora, 1 libre».
 * Solo cuenta los estados que hay, en un orden fijo.
 */
export function descripcionDeInmueble(direccion: string, unidades: readonly UnidadOcupacionPanel[]): string {
  const orden: EstadoOcupacionUnidad[] = ['AL_DIA', 'EN_MORA', 'PROGRAMADA', 'LIBRE'];
  const partes = orden
    .map((estado) => ({ estado, n: unidades.filter((u) => u.estado === estado).length }))
    .filter(({ n }) => n > 0)
    .map(({ estado, n }) => `${n} ${ETIQUETA_ESTADO_UNIDAD[estado]}`);
  return partes.length > 0 ? `${direccion}: ${partes.join(', ')}` : direccion;
}

/** «7 de 8 ocupadas». */
export const textoOcupadasDe = (ocupacion: OcupacionPanel) =>
  `${ocupacion.ocupadas} de ${ocupacion.unidades} ocupadas`;

export { plural };
