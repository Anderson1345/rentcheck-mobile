// Historial de pagos del inquilino (R4-A, U9): solo presentación. Ordena para mostrar y pliega los
// comprobantes REEMPLAZADO de cada período bajo una fila propia. El estado de cada pago lo da el
// servidor; nunca se ocultan pagos aprobados, en revisión ni rechazados.

interface PagoHistorial {
  id: string;
  /** Primer día del mes que cubre. */
  periodo: string;
  estado: string;
  creado_en: string;
  concepto?: string;
  quien_anoto?: string;
}

/** Lo que envió la persona por un mes: no cuenta un abono al saldo ni lo que anotó quien arrienda. */
const esEnvioDelMes = (p: PagoHistorial) =>
  p.estado !== 'REEMPLAZADO' && p.concepto !== 'SALDO_ANTERIOR' && p.quien_anoto !== 'ARRENDADOR';

export type ElementoHistorial<T> =
  { tipo: 'pago'; pago: T } | { tipo: 'reemplazados'; periodo: string; pagos: T[] };

/** Del período más reciente al más antiguo; dentro del período, del reporte más nuevo al más viejo. */
function compararPagos(a: PagoHistorial, b: PagoHistorial): number {
  const porPeriodo = b.periodo.slice(0, 10).localeCompare(a.periodo.slice(0, 10));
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
    const clave = pago.periodo.slice(0, 10);
    const grupo = porPeriodo.get(clave) ?? { visibles: [], reemplazados: [] };
    if (pago.estado === 'REEMPLAZADO') grupo.reemplazados.push(pago);
    else grupo.visibles.push(pago);
    porPeriodo.set(clave, grupo);
  }

  const elementos: ElementoHistorial<T>[] = [];
  for (const { visibles, reemplazados } of porPeriodo.values()) {
    for (const pago of visibles) elementos.push({ tipo: 'pago', pago });
    if (reemplazados.length > 0) {
      elementos.push({
        tipo: 'reemplazados',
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
    .filter((p) => esEnvioDelMes(p) && p.periodo.slice(0, 10) === pago.periodo.slice(0, 10))
    .sort((a, b) => a.creado_en.localeCompare(b.creado_en));
  const puesto = delMes.findIndex((p) => p.id === pago.id);
  if (puesto === -1 || puesto === delMes.length - 1) return null;
  return ORDINALES[puesto] ?? `${puesto + 1}.º`;
}
