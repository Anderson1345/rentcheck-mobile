// La barra del recaudo del Inicio v5: tres tramos que reparten exactamente lo esperado. Las cifras que se
// leen son siempre las del servidor; esto solo decide cuánto ancho ocupa cada tramo.
import type { RecaudoPanel } from '../api/panel';

export interface TramosRecaudo {
  aprobado: number;
  enRevision: number;
  sinReportar: number;
}

/** En centavos, sumando lo esperado; null si no hay recaudo esperado (no se dibuja barra). */
export function tramosDeRecaudo(r: RecaudoPanel): TramosRecaudo | null {
  const esperado = r.esperado_centavos;
  if (esperado <= 0) return null;
  const aprobado = Math.min(esperado, Math.max(0, r.aprobado_centavos));
  const enRevision = Math.min(esperado - aprobado, Math.max(0, r.en_revision_centavos));
  return { aprobado, enRevision, sinReportar: esperado - aprobado - enRevision };
}
