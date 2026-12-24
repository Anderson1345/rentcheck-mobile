// «Qué mes manda» en el Inicio del inquilino (RD5-7). Puro: los estados salen del estado de cuenta.
import type { PeriodoCuenta } from '../../api/contratos';
import type { PagoRespuesta } from '../../api/pagos';
import { fraseContraLoQueFalta, mesQueManda, puedeVerDatosDePago } from '../mesQueManda';

const periodo = (mes: string, estado: PeriodoCuenta['estado'], aprobado = 0): PeriodoCuenta => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 150_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});
const pago = (
  id: string,
  mes: string,
  estado: PagoRespuesta['estado'],
  creado = `${mes}-02T15:00:00.000Z`,
) =>
  ({
    id,
    periodo: `${mes}-01T00:00:00.000Z`,
    estado,
    creado_en: creado,
  }) as PagoRespuesta;

const resumen = (periodos: PeriodoCuenta[], pagos: PagoRespuesta[] = []) => {
  const m = mesQueManda(periodos, pagos);
  return m && [m.periodo.periodo.slice(0, 7), m.caso, m.pago?.id ?? null];
};

describe('mesQueManda: los seis casos', () => {
  it('por pagar: el próximo PENDIENTE', () => {
    expect(resumen([periodo('2026-10', 'PENDIENTE'), periodo('2026-09', 'PAGADO')])).toEqual([
      '2026-10',
      'por_pagar',
      null,
    ]);
  });

  it('vencido: el VENCIDO o PARCIAL más antiguo manda sobre lo demás', () => {
    const periodos = [
      periodo('2026-10', 'PENDIENTE'),
      periodo('2026-09', 'EN_REVISION'),
      periodo('2026-08', 'PARCIAL', 100_000_000),
      periodo('2026-07', 'VENCIDO'),
    ];
    expect(resumen(periodos)).toEqual(['2026-07', 'vencido', null]);
  });

  it('parcial', () => {
    expect(resumen([periodo('2026-08', 'PARCIAL', 100_000_000)])).toEqual([
      '2026-08',
      'parcial',
      null,
    ]);
  });

  it('en revisión: antes que un PENDIENTE, con el comprobante que se envió', () => {
    expect(
      resumen(
        [periodo('2026-09', 'EN_REVISION'), periodo('2026-10', 'PENDIENTE')],
        [pago('p1', '2026-09', 'PENDIENTE')],
      ),
    ).toEqual(['2026-09', 'en_revision', 'p1']);
  });

  it('pagado: el último PAGADO cuando no queda nada más, con su pago aprobado', () => {
    expect(
      resumen(
        [periodo('2026-08', 'PAGADO'), periodo('2026-09', 'PAGADO')],
        [pago('p8', '2026-08', 'APROBADO'), pago('p9', '2026-09', 'APROBADO')],
      ),
    ).toEqual(['2026-09', 'pagado', 'p9']);
  });

  it('rechazado sobre un período vencido: el último pago de ese mes está RECHAZADO', () => {
    expect(
      resumen(
        [periodo('2026-09', 'VENCIDO'), periodo('2026-10', 'PENDIENTE')],
        [
          pago('viejo', '2026-09', 'REEMPLAZADO', '2026-09-02T10:00:00.000Z'),
          pago('malo', '2026-09', 'RECHAZADO', '2026-09-03T10:00:00.000Z'),
        ],
      ),
    ).toEqual(['2026-09', 'rechazado', 'malo']);
  });

  it('un rechazo anterior no cuenta si después hubo otro pago', () => {
    expect(
      resumen(
        [periodo('2026-09', 'PARCIAL', 100_000_000)],
        [
          pago('malo', '2026-09', 'RECHAZADO', '2026-09-03T10:00:00.000Z'),
          pago('abono', '2026-09', 'APROBADO', '2026-09-04T10:00:00.000Z'),
        ],
      ),
    ).toEqual(['2026-09', 'parcial', null]);
  });

  it.each([
    ['EN_REVISION', 'en_revision'],
    ['PAGADO', 'pagado'],
  ] as const)('un rechazo no cambia un período %s', (estado, caso) => {
    expect(mesQueManda([periodo('2026-09', estado)], [pago('x', '2026-09', 'RECHAZADO')])?.caso).toBe(
      caso,
    );
  });

  it('el rechazo de OTRO mes no cuenta', () => {
    expect(resumen([periodo('2026-09', 'VENCIDO')], [pago('x', '2026-08', 'RECHAZADO')])).toEqual([
      '2026-09',
      'vencido',
      null,
    ]);
  });

  it('sin períodos no hay mes', () => {
    expect(mesQueManda([], [])).toBeNull();
  });
});

describe('puedeVerDatosDePago (regla 11)', () => {
  it('con contrato activo, o cerrado con períodos vencidos', () => {
    expect(puedeVerDatosDePago('ACTIVO', 0)).toBe(true);
    expect(puedeVerDatosDePago('VENCIDO', 1)).toBe(true);
    expect(puedeVerDatosDePago('TERMINADO_ANTICIPADAMENTE', 2)).toBe(true);
  });

  it('nunca con Programado o Cancelado, ni cerrado sin deuda', () => {
    expect(puedeVerDatosDePago('PROGRAMADO', 3)).toBe(false);
    expect(puedeVerDatosDePago('CANCELADO', 3)).toBe(false);
    expect(puedeVerDatosDePago('VENCIDO', 0)).toBe(false);
  });
});

describe('fraseContraLoQueFalta', () => {
  it('compara lo escrito con lo que falta, sin marcas de verificación', () => {
    expect(fraseContraLoQueFalta(150_000_000, 150_000_000, 'diciembre')).toBe(
      'Coincide con lo que te toca en diciembre.',
    );
    expect(fraseContraLoQueFalta(140_000_000, 150_000_000, 'diciembre')).toBe(
      'Son $100.000 menos de lo que falta.',
    );
    expect(fraseContraLoQueFalta(160_000_000, 150_000_000, 'diciembre')).toBe(
      'Son $100.000 más de lo que falta.',
    );
    expect(fraseContraLoQueFalta(null, 150_000_000, 'diciembre')).toBeNull();
  });
});
