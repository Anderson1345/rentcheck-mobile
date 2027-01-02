import type { PanelArrendador } from '../api/panel';
import { usePorDecidir } from '../consultas/decidir';
import { colaDeTareas, type Tarea } from './cola';
import type { PortalEnInicio } from './useDelPortal';

/** La cola completa de hoy, la misma del Inicio y de «Lo que falta por responder». */
export function useCola(
  panel: PanelArrendador | undefined,
  portal: PortalEnInicio,
  /** Inicio no pasa de cuatro peticiones; «Lo que te toca» sí tiene campo para preguntar cuáles son. */
  { enInicio = false } = {},
): Tarea[] {
  const { contratos_por_vencer: porVencer, contratos_por_decidir: porDecidir } = panel?.pendientes ?? {};
  // Solo si podrían repetirse hace falta saber cuáles son.
  const podrianRepetirse = (porVencer?.cantidad ?? 0) > 0 && (porDecidir?.cantidad ?? 0) > 0;
  const decidir = usePorDecidir(podrianRepetirse && !(enInicio && portal.sinMasPeticiones)).data;
  if (!panel) return [];
  return colaDeTareas(panel, new Set(Array.isArray(decidir) ? decidir.map((c) => c.contrato_id) : []), portal.tareas);
}
