// Lo que se descuenta del arriendo por un arreglo, mes por mes. Los valores son los del servidor; aquí solo se dice qué
// quedaría por pagar de cada mes.
import type { EstadoCuenta } from '../api/contratos';
import type { RolArreglo } from '../api/mantenimiento';
import type { RenglonDeMes } from '../componentes/v6/CuentaPorMeses';
import { conMayuscula, mesDelPeriodo } from '../pagos/presentacion';
import { diaDePeriodo } from '../pagos/reglas';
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

/**
 * `aceptado`: la cuenta ya trae ese descuento restado en `aPagarCentavos`. Si es una propuesta, se resta aquí para
 * mostrar cómo quedaría.
 */
export function cuentaDeDescuentos(
  descuentos: readonly Descuento[],
  cuenta: Pick<EstadoCuenta, 'periodos'> | undefined,
  { rol, aceptado }: { rol: RolArreglo; aceptado: boolean },
): CuentaDeDescuentos {
  const periodos = cuenta?.periodos ?? [];
  const canonDeHoy = periodos.at(-1)?.canonVigenteCentavos ?? null;
  const anios = new Set(descuentos.map((d) => d.periodo.slice(0, 4)));
  let conArriendoDeHoy = false;
  const renglones = descuentos.map((d): RenglonDeMes => {
    const dia = diaDePeriodo(d.periodo);
    const mes = periodos.find((p) => diaDePeriodo(p.periodo) === dia);
    let queda: number | null = null;
    if (mes) {
      const toca = mes.aPagarCentavos ?? mes.canonVigenteCentavos;
      queda = aceptado ? toca : toca - d.valor_centavos;
    } else if (canonDeHoy !== null) {
      queda = canonDeHoy - d.valor_centavos;
      conArriendoDeHoy = true;
    }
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
