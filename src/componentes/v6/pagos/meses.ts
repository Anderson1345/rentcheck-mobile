// Las ventanas de los meses de un arriendo, iguales para las dos partes: cuáles se ven, cómo se llaman y los que siguen
// para completar la fila.
import type { PeriodoCuenta } from '../../../api/contratos';
import { debePorFuera, estaEnAcuerdo, estaEnMora } from '../../../pagos/cuenta';
import { sumarMeses } from '../../../contratos/fechasContrato';
import { mesDelPeriodo } from '../../../pagos/presentacion';
import { diaDePeriodo } from '../../../pagos/reglas';
import { type ClaseVentana, VENTANA_DE_ESTADO, type VentanaDeFachada } from '../Escena';

/** Más meses que estos quedan detrás de «Ver meses anteriores». */
export const MESES_A_LA_VISTA = 12;

/**
 * Qué ventana le toca a un mes y, si hace falta, su palabra debajo. Roja solo si el servidor dice que está en mora: uno
 * en acuerdo o pagado en parte que todavía no se vence queda oscuro, con su palabra.
 */
export function comoSeVe(
  p: PeriodoCuenta,
  acuerdo?: Parameters<typeof debePorFuera>[1],
): { clase: ClaseVentana; estado?: string } {
  if (p.desacuerdo_abierto) return { clase: 'revision', estado: 'No coinciden' };
  if (p.estado === 'PAGADO' || p.estado === 'EN_REVISION') return { clase: VENTANA_DE_ESTADO[p.estado] };
  if (estaEnAcuerdo(p)) {
    return estaEnMora(p)
      ? { clase: 'debe', estado: debePorFuera(p, acuerdo) ? 'Falta una parte' : 'Cuota vencida' }
      : { clase: 'futuro', estado: 'En acuerdo' };
  }
  if (estaEnMora(p)) return { clase: 'debe' };
  return p.estado === 'PARCIAL'
    ? { clase: 'futuro', estado: 'Falta una parte' }
    : { clase: 'futuro' };
}

export interface VentanasDeMeses {
  ventanas: VentanaDeFachada[];
  /** Cuántos quedan sin mostrar. */
  ocultos: number;
  nombreDe: (p: PeriodoCuenta) => string;
  /** El mes que sigue al último, mientras el arriendo no se haya terminado. */
  siguientes: (i: number) => string | null;
}

export function ventanasDeMeses(
  periodos: readonly PeriodoCuenta[],
  {
    todos,
    hasta,
    verDe = comoSeVe,
  }: { todos: boolean; hasta: string | null; verDe?: (p: PeriodoCuenta) => ReturnType<typeof comoSeVe> },
): VentanasDeMeses {
  const ordenados = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const ocultos = todos ? 0 : Math.max(0, ordenados.length - MESES_A_LA_VISTA);
  const visibles = ordenados.slice(ocultos);
  // El año solo se escribe si el mismo mes sale dos veces.
  const conAnio = visibles.length > MESES_A_LA_VISTA;
  const nombre = (dia: string) =>
    conAnio ? `${mesDelPeriodo(dia)} ${dia.slice(0, 4)}` : mesDelPeriodo(dia);
  const ultimo = visibles.at(-1);
  return {
    ventanas: visibles.map((p) => ({
      clave: diaDePeriodo(p.periodo).slice(0, 7),
      nombre: nombre(diaDePeriodo(p.periodo)),
      ...verDe(p),
    })),
    ocultos,
    nombreDe: (p) => nombre(diaDePeriodo(p.periodo)),
    siguientes: (i) => {
      if (!ultimo || hasta === null) return null;
      const dia = sumarMeses(diaDePeriodo(ultimo.periodo), i + 1);
      return dia.slice(0, 7) <= hasta.slice(0, 7) ? nombre(dia) : null;
    },
  };
}
