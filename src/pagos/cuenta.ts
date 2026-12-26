// Cuánto toca pagar de un mes y si está en mora: lo dice el servidor (R27). Aquí está la única lectura de esos campos;
// ninguna pantalla mira el canon ni `estado` para decidirlo. Un servidor anterior no los manda: se deduce como antes.
import type { AcuerdoVigente, CuotaConEstado, EstadoCuenta, PeriodoCuenta } from '../api/contratos';

type Mes = Pick<
  PeriodoCuenta,
  'canonVigenteCentavos' | 'montoAprobadoCentavos' | 'estado' | 'aPagarCentavos' | 'en_mora' | 'en_acuerdo'
>;

/** El arriendo de ese mes con su descuento, si tiene. */
export const aPagarDe = (p: Pick<Mes, 'canonVigenteCentavos' | 'aPagarCentavos'>): number =>
  p.aPagarCentavos ?? p.canonVigenteCentavos;

/** Lo que falta de un mes. */
export const faltaDe = (
  p: Pick<Mes, 'canonVigenteCentavos' | 'aPagarCentavos' | 'montoAprobadoCentavos'>,
): number => Math.max(0, aPagarDe(p) - p.montoAprobadoCentavos);

export const estaEnMora = (p: Pick<Mes, 'estado' | 'en_mora'>): boolean =>
  p.en_mora ?? (p.estado === 'VENCIDO' || p.estado === 'PARCIAL');

/** Se paga con las cuotas de un acuerdo: ese mes no se paga directo. */
export const estaEnAcuerdo = (p: Pick<Mes, 'en_acuerdo'>): boolean => p.en_acuerdo === true;

/** Lo que se debe por meses. Uno en acuerdo se habla por su cuota. */
export const debeElMes = (p: Pick<Mes, 'estado' | 'en_mora' | 'en_acuerdo'>): boolean =>
  estaEnMora(p) && !estaEnAcuerdo(p);

/** La cuota que toca del acuerdo vigente. No se puede pagar otra antes. */
export function cuotaQueToca(acuerdo: AcuerdoVigente | null | undefined): CuotaConEstado | null {
  if (!acuerdo?.cuota_que_toca) return null;
  return acuerdo.cuotas.find((c) => c.id === acuerdo.cuota_que_toca) ?? null;
}

/**
 * Un mes del acuerdo en mora sin ninguna cuota vencida: debe algo que el acuerdo no cubre (por ejemplo, se anuló un pago
 * que ya se había descontado).
 */
export const debePorFuera = (
  p: Pick<Mes, 'estado' | 'en_mora' | 'en_acuerdo'>,
  acuerdo: Pick<AcuerdoVigente, 'con_cuota_vencida'> | null | undefined,
): boolean => Boolean(acuerdo) && !acuerdo?.con_cuota_vencida && estaEnAcuerdo(p) && estaEnMora(p);

/** «En acuerdo, vas al día» o «Hay una cuota vencida». `null`: no hay acuerdo. */
export function comoVaElAcuerdo(
  cuenta: Pick<EstadoCuenta, 'acuerdo_vigente'> & Partial<Pick<EstadoCuenta, 'periodos'>>,
  rol: 'arrendador' | 'inquilino',
): { texto: string; vencida: boolean } | null {
  const acuerdo = cuenta.acuerdo_vigente;
  if (!acuerdo) return null;
  if (acuerdo.con_cuota_vencida) return { texto: 'Hay una cuota vencida', vencida: true };
  if (cuenta.periodos?.some((p) => debePorFuera(p, acuerdo))) {
    return { texto: 'Falta algo que el acuerdo no cubre', vencida: true };
  }
  return { texto: `En acuerdo, ${rol === 'arrendador' ? 'va' : 'vas'} al día`, vencida: false };
}
