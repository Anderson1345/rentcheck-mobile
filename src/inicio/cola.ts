// La cola «Hoy te toca» del Inicio: qué tareas salen, en qué orden y con qué texto. Las cantidades, el monto en
// mora y los destinos de contratos son los del Panel del servidor; aquí solo se arma la fila.
import type { Href } from 'expo-router';

import type { PanelArrendador } from '../api/panel';
import { type MosaicoParaHoy, mosaicosParaHoy, plural } from '../panel/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

/** Cobrarle a una persona (el mensaje de un contrato). */
export const rutaCobrar = (contratoId: string): Href =>
  ({ pathname: '/cobrar', params: { contratoId } }) as Href;

export type ClaveTarea = MosaicoParaHoy['clave'] | 'cobrar' | 'decidir';

export interface Tarea {
  clave: ClaveTarea;
  titulo: string;
  detalle: string | null;
  /** «Hay 2 urgentes» (solo arreglos). */
  urgentes: string | null;
  destino: Href;
}

const ORDEN: readonly ClaveTarea[] = [
  'comprobantes',
  'cobrar',
  'solicitudes',
  'terminaciones',
  'incrementos',
  'decidir',
  'porVencer',
];

function textosDe({ clave, cantidad, texto }: MosaicoParaHoy): Pick<Tarea, 'titulo' | 'detalle'> {
  switch (clave) {
    case 'comprobantes':
      return { titulo: `Revisar ${cantidad} ${plural(cantidad, 'pago', 'pagos')}`, detalle: null };
    case 'solicitudes':
      return { titulo: `Ver ${cantidad} ${plural(cantidad, 'arreglo', 'arreglos')}`, detalle: null };
    case 'incrementos':
      return {
        titulo: `Subir ${cantidad} ${plural(cantidad, 'arriendo', 'arriendos')}`,
        detalle: 'Ya pasaron 12 meses',
      };
    case 'porVencer':
      return {
        titulo: `${cantidad} ${plural(cantidad, 'contrato termina', 'contratos terminan')} pronto`,
        detalle: 'En los próximos 30 días',
      };
    default:
      return { titulo: `${cantidad} ${texto}`, detalle: null };
  }
}

/** Solo las tareas con cantidad mayor que 0, en el orden del diseño. */
export function colaDeTareas(
  panel: Pick<PanelArrendador, 'pendientes' | 'mora' | 'morosos'>,
): Tarea[] {
  const { pendientes, mora, morosos } = panel;
  const tareas: Tarea[] = mosaicosParaHoy(pendientes).map((m) => {
    const urgentes = m.clave === 'solicitudes' ? pendientes.solicitudes_abiertas.urgentes : 0;
    return {
      clave: m.clave,
      ...textosDe(m),
      urgentes: urgentes > 0 ? `Hay ${urgentes} ${plural(urgentes, 'urgente', 'urgentes')}` : null,
      destino: m.destino,
    };
  });
  // Un servidor de antes no los manda.
  const decidir = pendientes.contratos_por_decidir;
  if (decidir && decidir.cantidad > 0) {
    tareas.push({
      clave: 'decidir',
      titulo: `Decidir si ${plural(decidir.cantidad, 'sigue', 'siguen')} ${decidir.cantidad} ${plural(decidir.cantidad, 'contrato', 'contratos')}`,
      detalle: decidir.fecha_limite_mas_cercana
        ? `Tienes hasta el ${formatearFechaLarga(decidir.fecha_limite_mas_cercana)}`
        : 'Están cerca de terminar',
      urgentes: null,
      destino: '/por-decidir' as unknown as Href,
    });
  }
  if (mora.contratos > 0) {
    // Con un solo contrato atrasado, directo a su mensaje; con varios, a Pagos, donde van de primeros.
    const unico = mora.contratos === 1 ? morosos[0]?.contrato_id : undefined;
    tareas.push({
      clave: 'cobrar',
      titulo: `Cobrar ${mora.contratos} ${plural(mora.contratos, 'arriendo', 'arriendos')}`,
      detalle: `Te deben ${centavosAPesosTexto(mora.total_centavos)}`,
      urgentes: null,
      destino: unico ? rutaCobrar(unico) : { pathname: '/pagos-arrendador' },
    });
  }
  return tareas.sort((a, b) => ORDEN.indexOf(a.clave) - ORDEN.indexOf(b.clave));
}
