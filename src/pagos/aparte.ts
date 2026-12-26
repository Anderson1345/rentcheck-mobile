// Lo que se paga aparte del arriendo de un mes: el saldo de antes, la parte de un arreglo que se aceptó pagar y la cuota
// que toca de un acuerdo. Cuánto falta de cada cosa lo dice el servidor.
import type { EstadoCuenta } from '../api/contratos';
import type { ConceptoPago, PagoRespuesta } from '../api/pagos';
import { cuotaQueToca } from './cuenta';

export interface CobroAparte {
  /** Única entre lo que se puede escoger. Nunca se confunde con un mes. */
  clave: string;
  concepto: Exclude<ConceptoPago, 'CANON'>;
  cobro_arreglo_id?: string;
  cuota_id?: string;
  /** «Saldo de antes», «Cuota 2 del acuerdo». */
  nombre: string;
  /** Dentro de una frase: «del saldo de antes», «de la cuota 2». */
  de: string;
  pendiente: number;
}

const MAXIMO_TITULO = 40;
export const tituloDeCobro = (titulo: string | null | undefined): string => {
  const limpio = titulo?.replace(/\s+/g, ' ').trim();
  if (!limpio) return 'Un arreglo';
  return limpio.length > MAXIMO_TITULO ? `${limpio.slice(0, MAXIMO_TITULO).trimEnd()}…` : limpio;
};

/** «Arreglo: La llave gotea». Sin título, «Un arreglo». */
export const nombreDeArreglo = (titulo: string | null | undefined): string =>
  titulo?.trim() ? `Arreglo: ${tituloDeCobro(titulo)}` : tituloDeCobro(null);

/** Lo que hoy se puede pagar aparte, de lo más viejo a lo más nuevo. De un acuerdo, solo la cuota que toca. */
export function cobrosAparte(cuenta: EstadoCuenta): CobroAparte[] {
  const saldo = cuenta.saldo_anterior;
  const acuerdo = cuenta.acuerdo_vigente ?? null;
  const cuota = cuotaQueToca(acuerdo);
  const enAcuerdo = new Set(acuerdo?.cobros_arreglo ?? []);
  return [
    ...(saldo && saldo.pendiente > 0 && !acuerdo?.cubre_saldo_anterior
      ? [
          {
            clave: 'SALDO',
            concepto: 'SALDO_ANTERIOR' as const,
            nombre: 'Saldo de antes',
            de: 'del saldo de antes',
            pendiente: saldo.pendiente,
          },
        ]
      : []),
    ...(cuota
      ? [
          {
            clave: `CUOTA-${cuota.id}`,
            concepto: 'CUOTA_ACUERDO' as const,
            cuota_id: cuota.id,
            nombre: `Cuota ${cuota.numero} del acuerdo`,
            de: `de la cuota ${cuota.numero}`,
            pendiente: cuota.pendiente_centavos,
          },
        ]
      : []),
    ...(cuenta.otros_cobros ?? [])
      .filter((o) => o.pendiente > 0 && !enAcuerdo.has(o.cobro_arreglo_id))
      .map((o) => ({
        clave: `COBRO-${o.cobro_arreglo_id}`,
        concepto: 'ARREGLO' as const,
        cobro_arreglo_id: o.cobro_arreglo_id,
        nombre: nombreDeArreglo(o.titulo),
        de: 'del arreglo',
        pendiente: o.pendiente,
      })),
  ];
}

/** Lo que pidió la ruta (`?cobroId=`, `?cuotaId=`). `undefined`: no pidió nada; `null`: ya no está por pagar. */
export function cobroPedido(
  cobros: readonly CobroAparte[],
  { cobroId, cuotaId }: { cobroId?: string; cuotaId?: string },
): CobroAparte | null | undefined {
  if (cobroId) return cobros.find((c) => c.cobro_arreglo_id === cobroId) ?? null;
  if (cuotaId) return cobros.find((c) => c.cuota_id === cuotaId) ?? null;
  return undefined;
}

/** Lo que se manda para decir qué se paga. */
export const conceptoDe = (
  c: CobroAparte,
): Pick<CobroAparte, 'concepto' | 'cobro_arreglo_id' | 'cuota_id'> => ({
  concepto: c.concepto,
  ...(c.cobro_arreglo_id ? { cobro_arreglo_id: c.cobro_arreglo_id } : {}),
  ...(c.cuota_id ? { cuota_id: c.cuota_id } : {}),
});

/** Los pagos de esa cosa y de ninguna otra. */
export const esPagoDe = (
  c: Pick<CobroAparte, 'concepto' | 'cobro_arreglo_id' | 'cuota_id'>,
  p: Pick<PagoRespuesta, 'concepto' | 'cobro_arreglo_id' | 'cuota_id'>,
): boolean =>
  p.concepto === c.concepto &&
  (c.cobro_arreglo_id === undefined || p.cobro_arreglo_id === c.cobro_arreglo_id) &&
  (c.cuota_id === undefined || p.cuota_id === c.cuota_id);
