// Quién va en «Mes a mes», en qué orden y cómo va. No decide quién debe ni pide nada: sale de lo que ya respondió el
// servidor en tres listas (los contratos, los morosos del Panel, también de contratos ya cerrados, y los pagos por
// revisar). El mes a mes completo de una persona está en sus pagos, al tocarla.
import type { ContratoResumen } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PanelArrendador } from '../../../api/panel';
import { type EstadoDePiso, textoDebe } from '../../../pagos/presentacion';
import { diaDePeriodo } from '../../../pagos/reglas';
import { esSaldoAnterior } from '../../../pagos/situacion';
import type { ClaseVentana } from '../Escena';

export interface Piso {
  contratoId: string;
  nombre: string;
  unidad: string;
  /** Debe algo: siempre queda a la vista. */
  debe: boolean;
  /** null: todavía no se sabe cómo va. */
  estado: EstadoDePiso | null;
  /** Los meses con algo por atender («AAAA-MM-DD»). */
  meses: ReadonlyMap<string, ClaseVentana>;
}

type PagoPorRevisar = Pick<PagoRespuesta, 'contrato_id' | 'periodo' | 'concepto'>;

const POR_REVISAR: EstadoDePiso = { texto: 'Por revisar', tono: 'azul' };
const AL_DIA: EstadoDePiso = { texto: 'Al día', tono: null };

export function pisosDeMesAMes(
  contratos: readonly ContratoResumen[],
  panel: Pick<PanelArrendador, 'mora' | 'morosos'> | undefined,
  porRevisar: readonly PagoPorRevisar[] | undefined,
): { atentos: Piso[]; alDia: Piso[] } {
  const morosos = panel?.morosos ?? [];
  const mesesDe = (contratoId: string, vencidos: readonly { periodo: string }[] = []) => {
    const meses = new Map<string, ClaseVentana>();
    for (const p of porRevisar ?? []) {
      if (p.contrato_id === contratoId && !esSaldoAnterior(p)) meses.set(diaDePeriodo(p.periodo), 'revision');
    }
    for (const p of vencidos) meses.set(diaDePeriodo(p.periodo), 'debe');
    return meses;
  };
  const deudores = morosos.map((m) => ({
    contratoId: m.contrato_id,
    nombre: m.inquilino?.nombre || m.unidad.nombre,
    unidad: m.inquilino?.nombre ? m.unidad.nombre : m.inmueble.direccion,
    debe: true,
    estado: { texto: textoDebe(m.periodos), tono: 'rojo' } as const,
    meses: mesesDe(m.contrato_id, m.periodos_detalle),
  }));
  const deben = new Set(deudores.map((d) => d.contratoId));
  const conPago = new Set((porRevisar ?? []).map((p) => p.contrato_id));
  // El Panel trae hasta 50: si hay más, de quien no está en la lista habla el estado guardado de su contrato.
  const listaRecortada = panel !== undefined && panel.mora.contratos > morosos.length;
  const activos = contratos
    .filter((c) => c.estado === 'ACTIVO' && !deben.has(c.id))
    .map((c): Piso => {
      const debe = listaRecortada && c.estado_pago === 'EN_MORA';
      return {
        contratoId: c.id,
        nombre: c.inquilino.nombre,
        unidad: c.unidad.nombre,
        debe,
        estado: debe
          ? { texto: 'Debe', tono: 'rojo' }
          : conPago.has(c.id)
            ? POR_REVISAR
            : panel && porRevisar
              ? AL_DIA
              : null,
        meses: mesesDe(c.id),
      };
    });
  const atento = (p: Piso) => p.debe || conPago.has(p.contratoId);
  return {
    atentos: [...deudores, ...activos.filter((p) => p.debe), ...activos.filter((p) => !p.debe && atento(p))],
    alDia: activos.filter((p) => !atento(p)),
  };
}

/** Las columnas: los últimos meses con algo por atender entre todos, de menor a mayor. */
export function mesesDePisos(pisos: readonly Piso[], cuantos: number): string[] {
  return [...new Set(pisos.flatMap((p) => [...p.meses.keys()]))].sort().slice(-cuantos);
}
