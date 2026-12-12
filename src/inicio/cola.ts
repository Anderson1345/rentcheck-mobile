// La cola «Por hacer» del Inicio v5: qué tareas salen, en qué orden y con qué texto. Las cantidades, el
// monto en mora y los destinos de contratos son los del Panel del servidor; aquí solo se arma la fila.
import type { Href } from 'expo-router';

import type { PanelArrendador } from '../api/panel';
import { type MosaicoParaHoy, mosaicosParaHoy, plural } from '../panel/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { textoContratosVencidos } from './cobrar';

/** La pantalla Cobrar (los tipos de rutas se regeneran al iniciar Expo). */
export const RUTA_COBRAR = '/cobrar' as Href;

export type ClaveTarea = MosaicoParaHoy['clave'] | 'cobrar';

export interface Tarea {
  clave: ClaveTarea;
  titulo: string;
  detalle: string | null;
  /** «2 urgentes» (solo arreglos). */
  urgentes: string | null;
  destino: Href;
}

const ORDEN: readonly ClaveTarea[] = [
  'comprobantes',
  'cobrar',
  'solicitudes',
  'terminaciones',
  'incrementos',
  'porVencer',
];

function tituloDe({ clave, cantidad, texto }: MosaicoParaHoy): string {
  if (clave === 'comprobantes') {
    return `Revisar ${cantidad} ${plural(cantidad, 'comprobante', 'comprobantes')}`;
  }
  if (clave === 'solicitudes') {
    return `${cantidad} ${plural(cantidad, 'arreglo abierto', 'arreglos abiertos')}`;
  }
  return `${cantidad} ${texto}`;
}

/** Solo las tareas con cantidad mayor que 0, en el orden del diseño. */
export function colaDeTareas(panel: Pick<PanelArrendador, 'pendientes' | 'mora'>): Tarea[] {
  const { pendientes, mora } = panel;
  const tareas: Tarea[] = mosaicosParaHoy(pendientes).map((m) => ({
    clave: m.clave,
    titulo: tituloDe(m),
    detalle: null,
    urgentes: m.urgentes ? m.urgentes.replace(/^·\s*/, '') : null,
    destino: m.destino,
  }));
  if (mora.contratos > 0) {
    tareas.push({
      clave: 'cobrar',
      titulo: 'Cobrar',
      detalle: `${textoContratosVencidos(mora.contratos)} · ${centavosAPesosTexto(mora.total_centavos)}`,
      urgentes: null,
      destino: RUTA_COBRAR,
    });
  }
  return tareas.sort((a, b) => ORDEN.indexOf(a.clave) - ORDEN.indexOf(b.clave));
}
