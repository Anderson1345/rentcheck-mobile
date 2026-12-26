// Historial de pagos del inquilino (R4-A, U9): solo presentación. Ordena para mostrar y pliega los
// comprobantes REEMPLAZADO de cada período bajo una fila propia. El estado de cada pago lo da el
// servidor; nunca se ocultan pagos aprobados, en revisión ni rechazados.

import type { ConceptoPago } from '../api/pagos';
import { esDeUnMes } from './situacion';

interface PagoHistorial {
  id: string;
  /** Primer día del mes que cubre. */
  periodo: string;
  estado: string;
  creado_en: string;
  concepto?: ConceptoPago;
  cobro_arreglo_id?: string | null;
  cuota_id?: string | null;
  quien_anoto?: string;
}

/** Qué paga: el mes, o la cosa que no es de ningún mes. Dos cosas distintas nunca se juntan. */
const claveDe = (p: PagoHistorial): string =>
  esDeUnMes(p)
    ? p.periodo.slice(0, 10)
    : [p.concepto, p.cobro_arreglo_id ?? p.cuota_id].filter(Boolean).join('-');

/** Lo que envió la persona por un mes: no cuenta lo que no es de un mes ni lo que anotó quien arrienda. */
const esEnvioDelMes = (p: PagoHistorial) =>
  p.estado !== 'REEMPLAZADO' && esDeUnMes(p) && p.quien_anoto !== 'ARRENDADOR';

export type ElementoHistorial<T> =
  { tipo: 'pago'; pago: T } | { tipo: 'reemplazados'; clave: string; periodo: string; pagos: T[] };

/** Lo que no es de un mes va donde se envió: el período que le pone el servidor es de antes del arriendo. */
const mesParaOrdenar = (p: PagoHistorial): string =>
  esDeUnMes(p) ? p.periodo.slice(0, 10) : `${p.creado_en.slice(0, 7)}-01`;

/** Del período más reciente al más antiguo; dentro del período, del reporte más nuevo al más viejo. */
function compararPagos(a: PagoHistorial, b: PagoHistorial): number {
  const porPeriodo = mesParaOrdenar(b).localeCompare(mesParaOrdenar(a));
  return porPeriodo !== 0 ? porPeriodo : b.creado_en.localeCompare(a.creado_en);
}

/**
 * Filas del historial: cada pago que no sea REEMPLAZADO es una fila; los REEMPLAZADO de un mismo
 * período van juntos en un grupo plegado al final de ese período.
 */
export function plegarReemplazados<T extends PagoHistorial>(
  pagos: readonly T[],
): ElementoHistorial<T>[] {
  const porPeriodo = new Map<string, { visibles: T[]; reemplazados: T[] }>();
  for (const pago of [...pagos].sort(compararPagos)) {
    const clave = claveDe(pago);
    const grupo = porPeriodo.get(clave) ?? { visibles: [], reemplazados: [] };
    if (pago.estado === 'REEMPLAZADO') grupo.reemplazados.push(pago);
    else grupo.visibles.push(pago);
    porPeriodo.set(clave, grupo);
  }

  const elementos: ElementoHistorial<T>[] = [];
  for (const [clave, { visibles, reemplazados }] of porPeriodo) {
    for (const pago of visibles) elementos.push({ tipo: 'pago', pago });
    if (reemplazados.length > 0) {
      elementos.push({
        tipo: 'reemplazados',
        clave,
        periodo: reemplazados[0].periodo,
        pagos: reemplazados,
      });
    }
  }
  return elementos;
}

/** "1 comprobante reemplazado" / "3 comprobantes reemplazados". */
export function textoReemplazados(cantidad: number): string {
  return cantidad === 1 ? '1 comprobante reemplazado' : `${cantidad} comprobantes reemplazados`;
}

const ORDINALES = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto'];

/** «primer», «segundo»… cuando un mes tiene varios envíos sin reemplazar; el último no lo lleva. */
export function ordinalDeEnvio<T extends PagoHistorial>(
  pago: T,
  pagos: readonly T[],
): string | null {
  if (!esEnvioDelMes(pago)) return null;
  const delMes = pagos
    .filter((p) => esEnvioDelMes(p) && claveDe(p) === claveDe(pago))
    .sort((a, b) => a.creado_en.localeCompare(b.creado_en));
  const puesto = delMes.findIndex((p) => p.id === pago.id);
  if (puesto === -1 || puesto === delMes.length - 1) return null;
  return ORDINALES[puesto] ?? `${puesto + 1}.º`;
}
