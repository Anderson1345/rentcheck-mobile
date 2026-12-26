// Textos y estado local de la pantalla Cobrar. Las reglas de contacto viven en src/cobro: aquí no hay
// ninguna. Lo que se marca al volver de WhatsApp es solo de esta visita: no se guarda ni afirma que el
// mensaje haya salido.
import type { PanelArrendador } from '../api/panel';
import type { PeriodoCuenta } from '../api/contratos';
import { nombreDelMes, plural, textoDias } from '../panel/presentacion';

/** El servidor entrega como máximo 50: se avisa cuando hay más. */
export const textoTope = (contratos: number, mostrados: number): string | null =>
  contratos > mostrados ? `Se muestran los ${mostrados} que más deben` : null;

export const textoAtraso = (meses: number, dias: number) =>
  `${meses} ${plural(meses, 'mes', 'meses')} · ${textoDias(dias)} de mora`;

export interface MesVencido {
  periodo: string;
  ventana: 'mora' | 'parcial';
  /** «Octubre», o «Diciembre 2025» si no es del año en curso. */
  etiqueta: string;
}

/** Los meses en mora que manda el Panel, del más antiguo al más nuevo. */
export function mesesVencidos(periodos: readonly Pick<PeriodoCuenta, 'periodo' | 'estado'>[], anioActual: number): MesVencido[] {
  return periodos
    .filter((p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL')
    .sort((a, b) => a.periodo.localeCompare(b.periodo))
    .map((p) => {
      const nombre = nombreDelMes(p.periodo.slice(0, 7));
      const anio = Number(p.periodo.slice(0, 4));
      const mes = `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`;
      return {
        periodo: p.periodo,
        ventana: p.estado === 'PARCIAL' ? 'parcial' : 'mora',
        etiqueta: anio === anioActual ? mes : `${mes} ${anio}`,
      };
    });
}

export interface Recorrido {
  /** Contrato cuyo WhatsApp se abrió y del que todavía no se vuelve. */
  pendiente: string | null;
  abiertos: readonly string[];
  /** El último del que se volvió: desde él se busca el que sigue. */
  ultimo: string | null;
}

export const RECORRIDO_INICIAL: Recorrido = { pendiente: null, abiertos: [], ultimo: null };

export const abrioWhatsApp = (r: Recorrido, contratoId: string): Recorrido => ({
  ...r,
  pendiente: contratoId,
});

export const noAbrio = (r: Recorrido): Recorrido => ({ ...r, pendiente: null });

/** La app volvió al frente. */
export function volvio(r: Recorrido): Recorrido {
  const { pendiente, abiertos } = r;
  if (pendiente === null) return r;
  return {
    pendiente: null,
    abiertos: abiertos.includes(pendiente) ? abiertos : [...abiertos, pendiente],
    ultimo: pendiente,
  };
}

/** Con quién seguir después de este contrato: el que toca y todavía no se abre. */
export function siguientePorCobrar(
  r: Recorrido,
  contratos: readonly string[],
  actual: string,
): string | null {
  const corte = contratos.indexOf(actual) + 1;
  const enOrden = [...contratos.slice(corte), ...contratos.slice(0, corte)];
  return enOrden.find((id) => id !== actual && !r.abiertos.includes(id)) ?? null;
}

/** `sigue`: el primero sin abrir después del último (o desde arriba si no queda ninguno debajo). */
export function marcaDeFila(
  r: Recorrido,
  contratos: readonly string[],
  contratoId: string,
): 'abierto' | 'sigue' | null {
  if (r.abiertos.includes(contratoId)) return 'abierto';
  if (r.ultimo === null) return null;
  const corte = contratos.indexOf(r.ultimo) + 1;
  const enOrden = [...contratos.slice(corte), ...contratos.slice(0, corte)];
  return enOrden.find((id) => !r.abiertos.includes(id)) === contratoId ? 'sigue' : null;
}

/** La cuota vencida de su acuerdo de pago, si tiene: se le cobra esa y no todo lo que debe. */
export const cuotaVencidaDe = (
  panel: Pick<PanelArrendador, 'pendientes'> | undefined,
  contratoId: string,
) => panel?.pendientes.cuotas_vencidas?.elementos.find((c) => c.contrato_id === contratoId) ?? null;
