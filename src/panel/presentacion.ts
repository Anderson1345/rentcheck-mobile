// Presentación del Panel: solo da formato a lo que entrega el servidor (nombres de mes, plurales,
// listas para la gráfica). No calcula reglas de negocio: ni mora, ni recaudo, ni promedios.

import type { Href } from 'expo-router';

import type {
  OcupacionPanel,
  PanelArrendador,
  PendientesPanel,
} from '../api/panel';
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

export interface MosaicoParaHoy {
  clave: 'comprobantes' | 'solicitudes' | 'porVencer' | 'incrementos' | 'terminaciones';
  cantidad: number;
  texto: string;
  /** Solo en solicitudes, con urgentes: "· 2 urgentes". */
  urgentes: string | null;
  destino: Href;
}

/**
 * "Para hoy" (R3-A): un mosaico por cada pendiente con conteo mayor que 0, en orden fijo. Las cifras son
 * las del servidor; aquí solo se elige el texto y a dónde lleva cada uno.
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
      destino: destinosPanel.comprobantes(),
    },
    {
      clave: 'solicitudes',
      cantidad: total,
      texto: plural(total, 'solicitud abierta', 'solicitudes abiertas'),
      urgentes: urgentes > 0 ? `· ${urgentes} ${plural(urgentes, 'urgente', 'urgentes')}` : null,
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
      destino: destinoDeLista(p.terminaciones_por_confirmar, destinosPanel.terminacion),
    },
  ];
  return todos.filter((m) => m.cantidad > 0);
}

/** "1 día" / "38 días". */
export const textoDias = (dias: number) => `${dias} ${plural(dias, 'día', 'días')}`;

/** La insignia de la pestaña Pagos es el conteo de comprobantes por validar; sin Panel, no hay insignia. */
export function conteoDePagos(panel: PanelArrendador | undefined): number | undefined {
  return panel?.pendientes.comprobantes_por_validar;
}

export { plural };
