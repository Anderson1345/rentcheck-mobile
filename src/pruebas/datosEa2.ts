// Lo de la etapa 4 como lo responde el servidor: la cuenta con acuerdo, otros cobros y descuentos. Hoy es HOY_PRUEBAS
// (2 de octubre de 2026).
import { ErrorApi } from '../api/cliente';
import type { AcuerdoVigente, CuotaConEstado, EstadoCuenta, OtroCobro, PeriodoCuenta } from '../api/contratos';

export const fallo = (codigo: string, detalles?: unknown, status = 409) =>
  new ErrorApi({ status, codigo, mensaje: codigo, detalles });

const CANON = 130_000_000;

export function mesEa2(mes: string, estado: PeriodoCuenta['estado'], extra: Partial<PeriodoCuenta> = {}): PeriodoCuenta {
  return {
    periodo: `${mes}-01T00:00:00.000Z`,
    fechaLimite: `${mes}-05T00:00:00.000Z`,
    canonVigenteCentavos: CANON,
    estado,
    montoAprobadoCentavos: estado === 'PAGADO' ? CANON : 0,
    descuentoCentavos: 0,
    aPagarCentavos: CANON,
    en_acuerdo: false,
    en_mora: estado === 'VENCIDO',
    desacuerdo_abierto: false,
    ...extra,
  };
}

export const cuotaEa2 = (
  numero: number,
  estado: CuotaConEstado['estado'],
  vence: string,
  extra: Partial<CuotaConEstado> = {},
): CuotaConEstado => ({
  id: `q${numero}`,
  numero,
  valor_centavos: 55_000_000,
  vence: `${vence}T00:00:00.000Z`,
  pagado_centavos: estado === 'PAGADO' ? 55_000_000 : 0,
  pendiente_centavos: estado === 'PAGADO' ? 0 : 55_000_000,
  estado,
  ...extra,
});

export const acuerdoVigenteEa2 = (extra: Partial<AcuerdoVigente> = {}): AcuerdoVigente => ({
  id: 'a1',
  pendiente_centavos: 110_000_000,
  cuotas: [
    cuotaEa2(1, 'PAGADO', '2026-09-20'),
    cuotaEa2(2, 'PENDIENTE', '2026-10-20'),
    cuotaEa2(3, 'PENDIENTE', '2026-11-20'),
  ],
  cuota_que_toca: 'q2',
  con_cuota_vencida: false,
  cubre_saldo_anterior: false,
  cobros_arreglo: [],
  ...extra,
});

export const otroCobroEa2 = (extra: Partial<OtroCobro> = {}): OtroCobro => ({
  cobro_arreglo_id: 'k1',
  solicitud_id: 's1',
  titulo: 'Humedad en la habitación',
  total: 9_000_000,
  pagado: 0,
  pendiente: 9_000_000,
  desde: '2026-09-29T15:00:00.000Z',
  ...extra,
});

export const cuentaEa2 = (extra: Partial<EstadoCuenta> = {}): EstadoCuenta => ({
  estadoPago: 'pendiente',
  periodos: [mesEa2('2026-08', 'PAGADO'), mesEa2('2026-09', 'PAGADO'), mesEa2('2026-10', 'PENDIENTE')],
  saldo_anterior: null,
  otros_cobros: [],
  descuentos_por_venir: [],
  acuerdo_vigente: null,
  saldo_a_favor_centavos: 0,
  ...extra,
});
