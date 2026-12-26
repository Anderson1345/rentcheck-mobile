// R27: cuánto se debe y si está en mora lo dice el servidor; y lo que no es de un mes nunca pasa por uno.
import type { EstadoCuenta, PeriodoCuenta } from '../../api/contratos';
import { ErrorApi } from '../../api/cliente';
import type { ConceptoPago } from '../../api/pagos';
import { comoSeVe } from '../../componentes/v6/pagos/meses';
import { mesQueManda } from '../../inquilino/mesQueManda';
import { titularDeMisPagos } from '../../inquilino/misPagos';
import { pagoEjemplo } from '../../pruebas/datosPagos';
import { cobrosAparte, cobroPedido, conceptoDe, esPagoDe } from '../aparte';
import { aPagarDe, comoVaElAcuerdo, cuotaQueToca, debeElMes, estaEnMora, faltaDe } from '../cuenta';
import { destinoDeError } from '../errorConDestino';
import { plegarReemplazados } from '../historial';
import { compararReportadoEsperado, deudaDelContrato } from '../presentacion';
import { comparacionDePago, montoSugerido, periodosReportables } from '../reglas';
import {
  conceptoDeRecibo,
  deLoQueCubre,
  esDeUnMes,
  queCubre,
  tituloDeLoQueCubre,
} from '../situacion';

const mes = (extra: Partial<PeriodoCuenta> = {}): PeriodoCuenta => ({
  periodo: '2026-10-01T00:00:00.000Z',
  fechaLimite: '2026-10-05T00:00:00.000Z',
  canonVigenteCentavos: 130_000_000,
  montoAprobadoCentavos: 0,
  estado: 'VENCIDO',
  ...extra,
});
const enAcuerdo = mes({ en_acuerdo: true, en_mora: false });

describe('cuánto toca pagar de un mes', () => {
  it('es aPagarCentavos y no el canon: con el canon completo se paga de más', () => {
    const p = mes({ descuentoCentavos: 30_000_000, aPagarCentavos: 100_000_000 });
    expect(aPagarDe(p)).toBe(100_000_000);
    expect(montoSugerido(p)).toBe(100_000_000);
    expect(faltaDe({ ...p, montoAprobadoCentavos: 40_000_000 })).toBe(60_000_000);
    expect(deudaDelContrato([p]).totalCentavos).toBe(100_000_000);
  });

  it('un servidor de antes no lo manda: es el canon', () => {
    expect(aPagarDe(mes())).toBe(130_000_000);
    expect(montoSugerido(mes({ montoAprobadoCentavos: 30_000_000 }))).toBe(100_000_000);
  });

  it('un pago por el valor con descuento es el correcto, no «faltan»', () => {
    const pago = pagoEjemplo('p1', { monto_centavos: 70_000_000, descuento_del_mes_centavos: 30_000_000 });
    expect(compararReportadoEsperado(pago).tipo).toBe('igual');
    expect(comparacionDePago(pago)).toMatchObject({ canon: 70_000_000, saldo: 70_000_000, aviso: null });
  });
});

describe('la mora la dice en_mora', () => {
  it('un mes en acuerdo sigue VENCIDO y no se debe ni sale en rojo', () => {
    expect(estaEnMora(enAcuerdo)).toBe(false);
    expect(comoSeVe(enAcuerdo)).toEqual({ clase: 'futuro', estado: 'En acuerdo' });
    expect(deudaDelContrato([enAcuerdo]).periodos).toEqual([]);
  });

  it('con una cuota vencida vuelve la mora, pero se habla de la cuota', () => {
    const p = mes({ en_acuerdo: true, en_mora: true });
    expect(comoSeVe(p)).toEqual({ clase: 'debe', estado: 'Cuota vencida' });
    expect(debeElMes(p)).toBe(false);
  });

  it('pagado en parte y sin vencer no es una deuda', () => {
    const p = mes({ estado: 'PARCIAL', en_mora: false, montoAprobadoCentavos: 50_000_000 });
    expect(comoSeVe(p)).toEqual({ clase: 'futuro', estado: 'Falta una parte' });
    expect(mesQueManda([p], [])?.caso).toBe('por_pagar');
  });

  it.each([
    ['VENCIDO', 'debe'],
    ['PARCIAL', 'debe'],
    ['PAGADO', 'pago'],
    ['EN_REVISION', 'revision'],
    ['PENDIENTE', 'futuro'],
  ] as const)('servidor de antes: %s se ve %s', (estado, clase) => {
    expect(comoSeVe(mes({ estado }))).toEqual({ clase });
  });

  it('un desacuerdo abierto se ve en el mes sin abrirlo', () => {
    expect(comoSeVe(mes({ estado: 'PAGADO', desacuerdo_abierto: true }))).toEqual({
      clase: 'revision',
      estado: 'No coinciden',
    });
  });
});

describe('un mes en acuerdo no se paga directo', () => {
  const noviembre = mes({ periodo: '2026-11-01T00:00:00.000Z', estado: 'PENDIENTE', en_mora: false });
  it('no se ofrece para pagar ni para anotar', () => {
    expect(periodosReportables([enAcuerdo, noviembre], 'ACTIVO')).toEqual([noviembre]);
    expect(periodosReportables([enAcuerdo], 'VENCIDO')).toEqual([]);
  });
  it('el Inicio habla del mes que sí se paga; si no hay otro, dice que va en el acuerdo', () => {
    expect(mesQueManda([enAcuerdo, noviembre], [])?.periodo).toBe(noviembre);
    expect(mesQueManda([enAcuerdo], [])?.caso).toBe('en_acuerdo');
  });
  it('Mis pagos dice cómo va el acuerdo, no que debe', () => {
    const titular = titularDeMisPagos({
      estadoContrato: 'ACTIVO',
      fechaInicio: '2026-01-01',
      periodos: [enAcuerdo],
      hoy: '2026-11-20',
      acuerdo: { texto: 'En acuerdo, vas al día', vencida: false },
    });
    expect(titular).toEqual({ titulo: 'En acuerdo, vas al día' });
  });
});

const CUENTA: EstadoCuenta = {
  estadoPago: 'pendiente',
  periodos: [],
  saldo_anterior: { inicial: 5, pagado: 0, pendiente: 5, en_desacuerdo: false },
  otros_cobros: [
    {
      cobro_arreglo_id: 'k1',
      solicitud_id: 's1',
      titulo: 'Humedad en la habitación',
      total: 9_000_000,
      pagado: 2_000_000,
      pendiente: 7_000_000,
      desde: '2026-10-29T00:00:00.000Z',
    },
    {
      cobro_arreglo_id: 'k2',
      solicitud_id: 's2',
      titulo: null,
      total: 5,
      pagado: 5,
      pendiente: 0,
      desde: '2026-10-29T00:00:00.000Z',
    },
  ],
  acuerdo_vigente: {
    id: 'a1',
    pendiente_centavos: 110,
    cuota_que_toca: 'q2',
    con_cuota_vencida: false,
    cubre_saldo_anterior: false,
    cobros_arreglo: [],
    cuotas: [
      {
        id: 'q1',
        numero: 1,
        valor_centavos: 55,
        vence: '2026-10-05T00:00:00.000Z',
        pagado_centavos: 55,
        pendiente_centavos: 0,
        estado: 'PAGADO',
      },
      {
        id: 'q2',
        numero: 2,
        valor_centavos: 55,
        vence: '2026-11-05T00:00:00.000Z',
        pagado_centavos: 5,
        pendiente_centavos: 50,
        estado: 'PARCIAL',
      },
    ],
  },
};

describe('lo que se paga aparte', () => {
  it('el saldo, la cuota que toca y los cobros pendientes; nada que ya esté pagado', () => {
    expect(cobrosAparte(CUENTA).map((c) => [c.nombre, c.pendiente])).toEqual([
      ['Saldo de antes', 5],
      ['Cuota 2 del acuerdo', 50],
      ['Arreglo: Humedad en la habitación', 7_000_000],
    ]);
    expect(cuotaQueToca(CUENTA.acuerdo_vigente)?.id).toBe('q2');
  });

  it('lo que cubre un acuerdo se paga con su cuota, no por su lado', () => {
    const acuerdo = { ...CUENTA.acuerdo_vigente!, cubre_saldo_anterior: true, cobros_arreglo: ['k1'] };
    expect(cobrosAparte({ ...CUENTA, acuerdo_vigente: acuerdo }).map((c) => c.concepto)).toEqual([
      'CUOTA_ACUERDO',
    ]);
  });

  it('un servidor de antes: solo el saldo', () => {
    const { otros_cobros: _o, acuerdo_vigente: _a, ...viejo } = CUENTA;
    expect(cobrosAparte(viejo).map((c) => c.concepto)).toEqual(['SALDO_ANTERIOR']);
  });

  it('lo que pide la ruta: esa cosa, o que ya no está por pagar', () => {
    const cobros = cobrosAparte(CUENTA);
    expect(cobroPedido(cobros, {})).toBeUndefined();
    expect(cobroPedido(cobros, { cuotaId: 'q1' })).toBeNull();
    const cobro = cobroPedido(cobros, { cobroId: 'k1' })!;
    expect(conceptoDe(cobro)).toEqual({ concepto: 'ARREGLO', cobro_arreglo_id: 'k1' });
    expect(esPagoDe(cobro, { concepto: 'ARREGLO', cobro_arreglo_id: 'k1' })).toBe(true);
    expect(esPagoDe(cobro, { concepto: 'ARREGLO', cobro_arreglo_id: 'otro' })).toBe(false);
  });

  it('cómo va el acuerdo, para cada quien', () => {
    expect(comoVaElAcuerdo(CUENTA, 'inquilino')?.texto).toBe('En acuerdo, vas al día');
    expect(comoVaElAcuerdo(CUENTA, 'arrendador')?.texto).toBe('En acuerdo, va al día');
    const vencida = { ...CUENTA.acuerdo_vigente!, con_cuota_vencida: true };
    expect(comoVaElAcuerdo({ acuerdo_vigente: vencida }, 'arrendador')).toEqual({
      texto: 'Hay una cuota vencida',
      vencida: true,
    });
    expect(comoVaElAcuerdo({ acuerdo_vigente: null }, 'arrendador')).toBeNull();
  });
});

describe('de qué es un pago', () => {
  const periodo = '2026-05-01T00:00:00.000Z';
  it.each(['SALDO_ANTERIOR', 'ARREGLO', 'CUOTA_ACUERDO', 'DEL_FUTURO'] as ConceptoPago[])(
    '%s nunca nombra el mes que le pone el servidor',
    (concepto) => {
      const pago = { concepto, periodo };
      expect(esDeUnMes(pago)).toBe(false);
      const dichos = [
        queCubre(pago),
        deLoQueCubre(pago),
        tituloDeLoQueCubre(pago),
        conceptoDeRecibo(pago),
      ].join(' ');
      expect(dichos).not.toMatch(/mayo|null|undefined/i);
    },
  );

  it('el arriendo sí, y no tiene otro concepto en el recibo', () => {
    expect(tituloDeLoQueCubre({ concepto: 'CANON', periodo })).toBe('Mayo');
    expect(conceptoDeRecibo({ concepto: 'CANON' })).toBeNull();
  });

  it('en lo enviado, el comprobante reemplazado de una cuota no se junta con el de un mes', () => {
    const base = { periodo, creado_en: '2026-10-05T15:00:00.000Z', estado: 'REEMPLAZADO' };
    const filas = plegarReemplazados([
      { ...base, id: '1', concepto: 'CANON' as const },
      { ...base, id: '2', concepto: 'CUOTA_ACUERDO' as const, cuota_id: 'q1' },
      { ...base, id: '3', concepto: 'ARREGLO' as const, cobro_arreglo_id: 'k1' },
    ]);
    expect(filas.map((f) => (f.tipo === 'reemplazados' ? f.pagos.length : 0))).toEqual([1, 1, 1]);
  });
});

describe('un error que nombra otra cosa lleva a ella', () => {
  const error = (codigo: string, detalles?: unknown) =>
    new ErrorApi({ status: 409, codigo, mensaje: codigo, detalles });
  it('un pago por revisar', () => {
    const e = error('PAGO_POR_REVISAR', { pago_id: 'p9' });
    expect(destinoDeError(e, 'arrendador', 'c1')?.ruta).toEqual({ pathname: '/pago/[id]', params: { id: 'p9' } });
    expect(destinoDeError(e, 'inquilino', 'c1')?.ruta).toEqual({
      pathname: '/enviado/[id]',
      params: { id: 'p9', contratoId: 'c1' },
    });
  });
  it.each(['MES_EN_ACUERDO', 'CUOTA_ANTERIOR_PENDIENTE'])('%s lleva a la cuota', (codigo) => {
    const e = error(codigo, { cuota_id: 'q2' });
    expect(destinoDeError(e, 'arrendador', 'c1')?.ruta).toEqual({
      pathname: '/me-pago',
      params: { contratoId: 'c1', cuotaId: 'q2' },
    });
    expect(destinoDeError(e, 'inquilino', 'c1')?.ruta).toEqual({
      pathname: '/mi-contrato/[id]/abonar',
      params: { id: 'c1', cuotaId: 'q2' },
    });
    expect(destinoDeError(error(codigo), 'arrendador', 'c1')).not.toBeNull();
  });
  it('los demás solo dicen qué pasó', () => {
    expect(destinoDeError(error('SUPERA_EL_COBRO'), 'arrendador', 'c1')).toBeNull();
    expect(destinoDeError(new Error('x'), 'arrendador', 'c1')).toBeNull();
  });
});
