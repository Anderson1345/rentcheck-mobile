// Lo que se descuenta del arriendo por un arreglo, mes por mes. Los valores son los del servidor; aquí solo se dice qué
// quedaría por pagar de cada mes.
import type { EstadoCuenta } from '../api/contratos';
import type { RolArreglo } from '../api/mantenimiento';
import type { PagoRespuesta } from '../api/pagos';
import type { RenglonDeMes } from '../componentes/v6/CuentaPorMeses';
import { conMayuscula, mesDelPeriodo } from '../pagos/presentacion';
import { aPagarDe } from '../pagos/cuenta';
import { diaDePeriodo } from '../pagos/reglas';
import { esDeUnMes } from '../pagos/situacion';
import { centavosAPesosTexto } from '../utilidades/dinero';

interface Descuento {
  periodo: string;
  valor_centavos: number;
}

export interface CuentaDeDescuentos {
  renglones: RenglonDeMes[];
  /** Hay meses que todavía no están en la cuenta: se calcularon con el arriendo de hoy. */
  conArriendoDeHoy: boolean;
}

type Cuenta = Pick<EstadoCuenta, 'periodos' | 'descuentos_por_venir'>;

/** El del mes más nuevo que trae la cuenta: no se supone en qué orden viene. */
const canonMasNuevo = (periodos: EstadoCuenta['periodos']): number | null =>
  periodos.length === 0
    ? null
    : periodos.reduce((a, b) => (b.periodo > a.periodo ? b : a)).canonVigenteCentavos;

/** Lo que tocaría pagar de un mes que la cuenta todavía no trae, con todo lo que ya se aceptó descontar de él. */
function tocaDeUnMesPorVenir(cuenta: Cuenta | undefined, dia: string): number | null {
  const canon = canonMasNuevo(cuenta?.periodos ?? []);
  if (canon === null) return null;
  const yaDescontado = (cuenta?.descuentos_por_venir ?? []).find((d) => diaDePeriodo(d.periodo) === dia);
  return canon - (yaDescontado?.valor_centavos ?? 0);
}

/**
 * Los que el servidor quita si los dos aceptan (`descuentosQueSePuedenQuitar`): los de meses que no han llegado, o que no
 * se han vencido y no tienen ningún pago, aprobado o sin responder.
 */
export function descuentosQuitables<D extends Descuento>(
  descuentos: readonly D[],
  { periodos }: Pick<EstadoCuenta, 'periodos'>,
  sinResponder: readonly Pick<PagoRespuesta, 'periodo' | 'estado' | 'concepto'>[],
): D[] {
  const conPago = new Set(
    sinResponder
      .filter((p) => p.estado === 'PENDIENTE' && esDeUnMes(p))
      .map((p) => diaDePeriodo(p.periodo)),
  );
  return descuentos.filter((d) => {
    const dia = diaDePeriodo(d.periodo);
    const mes = periodos.find((p) => diaDePeriodo(p.periodo) === dia);
    return (
      !mes || (mes.estado === 'PENDIENTE' && mes.montoAprobadoCentavos === 0 && !conPago.has(dia))
    );
  });
}

/** Cuánto se pagaría de cada mes si se dejan de descontar los que se pueden quitar (`descuentosQuitables`). */
export function cuentaSinDescuentos(
  descuentos: readonly Descuento[],
  cuenta: Cuenta | undefined,
  rol: RolArreglo,
): CuentaDeDescuentos {
  const anios = new Set(descuentos.map((d) => d.periodo.slice(0, 4)));
  let conArriendoDeHoy = false;
  const renglones = descuentos.map((d): RenglonDeMes => {
    const dia = diaDePeriodo(d.periodo);
    const mes = cuenta?.periodos.find((p) => diaDePeriodo(p.periodo) === dia);
    const toca = mes ? aPagarDe(mes) : tocaDeUnMesPorVenir(cuenta, dia);
    if (!mes && toca !== null) conArriendoDeHoy = true;
    const nombre = conMayuscula(mesDelPeriodo(d.periodo));
    return {
      clave: dia,
      mes: anios.size > 1 ? `${nombre} de ${dia.slice(0, 4)}` : nombre,
      valor: centavosAPesosTexto(d.valor_centavos),
      ...(toca === null
        ? {}
        : {
            cambio: `${rol === 'arrendador' ? 'Recibirías' : 'Pagarías'} ${centavosAPesosTexto(toca + d.valor_centavos)}`,
          }),
    };
  });
  return { renglones, conArriendoDeHoy };
}

/**
 * `aceptado`: la cuenta ya trae ese descuento restado (en `aPagarCentavos` o en `descuentos_por_venir`). Si es una propuesta, se resta aquí para
 * mostrar cómo quedaría.
 */
export function cuentaDeDescuentos(
  descuentos: readonly Descuento[],
  cuenta: Cuenta | undefined,
  { rol, aceptado }: { rol: RolArreglo; aceptado: boolean },
): CuentaDeDescuentos {
  const anios = new Set(descuentos.map((d) => d.periodo.slice(0, 4)));
  let conArriendoDeHoy = false;
  const renglones = descuentos.map((d): RenglonDeMes => {
    const dia = diaDePeriodo(d.periodo);
    const mes = cuenta?.periodos.find((p) => diaDePeriodo(p.periodo) === dia);
    const toca = mes ? aPagarDe(mes) : tocaDeUnMesPorVenir(cuenta, dia);
    const queda = toca === null || aceptado ? toca : toca - d.valor_centavos;
    if (!mes && toca !== null) conArriendoDeHoy = true;
    const nombre = conMayuscula(mesDelPeriodo(d.periodo));
    const verbo =
      rol === 'arrendador'
        ? aceptado
          ? 'Recibes'
          : 'Recibirías'
        : aceptado
          ? 'Pagas'
          : 'Pagarías';
    return {
      clave: dia,
      mes: anios.size > 1 ? `${nombre} de ${dia.slice(0, 4)}` : nombre,
      valor: `– ${centavosAPesosTexto(d.valor_centavos)}`,
      ...(queda !== null && queda >= 0 ? { cambio: `${verbo} ${centavosAPesosTexto(queda)}` } : {}),
    };
  });
  return { renglones, conArriendoDeHoy };
}
