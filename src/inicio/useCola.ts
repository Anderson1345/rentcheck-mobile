import type { PanelArrendador } from '../api/panel';
import { usePorDecidir } from '../consultas/decidir';
import { colaDeTareas, type Tarea } from './cola';

/** La cola completa de hoy, la misma del Inicio y de «Lo que falta por responder». */
export function useCola(panel: PanelArrendador | undefined): Tarea[] {
  const { contratos_por_vencer: porVencer, contratos_por_decidir: porDecidir } = panel?.pendientes ?? {};
  // Solo si podrían repetirse hace falta saber cuáles son.
  const decidir = usePorDecidir((porVencer?.cantidad ?? 0) > 0 && (porDecidir?.cantidad ?? 0) > 0).data;
  if (!panel) return [];
  return colaDeTareas(panel, new Set(Array.isArray(decidir) ? decidir.map((c) => c.contrato_id) : []));
}
