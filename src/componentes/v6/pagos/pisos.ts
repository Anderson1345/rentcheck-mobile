// Quién va en «Mes a mes» y en qué orden. No decide quién debe: eso lo dicen el Panel (morosos, también de
// contratos ya cerrados) y los pagos por revisar que responde el servidor.
import type { ContratoResumen } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PanelArrendador } from '../../../api/panel';

export interface Piso {
  contratoId: string;
  nombre: string;
  unidad: string;
  /** Meses que debe según el Panel; null si no debe. */
  meses: number | null;
}

export function pisosDeMesAMes(
  contratos: readonly ContratoResumen[],
  morosos: PanelArrendador['morosos'],
  porRevisar: readonly Pick<PagoRespuesta, 'contrato_id'>[],
): { atentos: Piso[]; alDia: Piso[] } {
  const deudores = morosos.map((m) => ({
    contratoId: m.contrato_id,
    nombre: m.inquilino?.nombre || m.unidad.nombre,
    unidad: m.inquilino?.nombre ? m.unidad.nombre : m.inmueble.direccion,
    meses: m.periodos,
  }));
  const deben = new Set(deudores.map((d) => d.contratoId));
  const conPago = new Set(porRevisar.map((p) => p.contrato_id));
  const activos = contratos
    .filter((c) => c.estado === 'ACTIVO' && !deben.has(c.id))
    .map((c) => ({
      contratoId: c.id,
      nombre: c.inquilino.nombre,
      unidad: c.unidad.nombre,
      meses: null,
    }));
  return {
    atentos: [...deudores, ...activos.filter((a) => conPago.has(a.contratoId))],
    alDia: activos.filter((a) => !conPago.has(a.contratoId)),
  };
}
