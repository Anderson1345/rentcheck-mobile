// «Mis pagos» del inquilino (v6, pantalla 74): el titular y la frase de resumen. Puras: reciben «hoy».
import type { PeriodoCuenta } from '../../api/contratos';
import { fraseDeMisPagos, titularDeMisPagos } from '../misPagos';

const HOY = '2026-12-02';

const periodo = (
  mes: string,
  estado: PeriodoCuenta['estado'],
  aprobado = estado === 'PAGADO' ? 130_000_000 : 0,
): PeriodoCuenta => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 130_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});

const frase = (periodos: PeriodoCuenta[], estadoContrato = 'ACTIVO' as const, hoy = HOY) =>
  fraseDeMisPagos({
    estadoContrato,
    fechaInicio: '2026-01-01T00:00:00.000Z',
    periodos,
    hoy,
  });

describe('fraseDeMisPagos', () => {
  it('al día: hasta el último mes pagado', () => {
    expect(frase([periodo('2026-10', 'PAGADO'), periodo('2026-11', 'PAGADO')])).toBe(
      'Al día hasta noviembre.',
    );
  });

  it('en revisión: dice hasta dónde está al día y qué mes se revisa', () => {
    expect(frase([periodo('2026-12', 'EN_REVISION'), periodo('2026-11', 'PAGADO')])).toBe(
      'Al día hasta noviembre. Diciembre está por revisar.',
    );
  });

  it('en revisión sin meses pagados', () => {
    expect(frase([periodo('2026-12', 'EN_REVISION')])).toBe('Diciembre está por revisar.');
  });

  it('no salta un mes sin resolver para decir «al día hasta»', () => {
    expect(
      frase([
        periodo('2026-09', 'PAGADO'),
        periodo('2026-10', 'EN_REVISION'),
        periodo('2026-11', 'PAGADO'),
      ]),
    ).toBe('Al día hasta septiembre. Octubre está por revisar.');
  });

  it('varios meses en revisión', () => {
    expect(frase([periodo('2026-11', 'EN_REVISION'), periodo('2026-12', 'EN_REVISION')])).toBe(
      'Noviembre y diciembre están por revisar.',
    );
  });

  it('debe meses: los cuenta y los nombra, en segunda persona', () => {
    expect(
      frase([
        periodo('2026-09', 'PAGADO'),
        periodo('2026-10', 'VENCIDO'),
        periodo('2026-11', 'VENCIDO'),
        periodo('2026-12', 'PENDIENTE'),
      ]),
    ).toBe('Debes 2 meses: octubre y noviembre.');
    expect(frase([periodo('2026-11', 'VENCIDO')])).toBe('Debes 1 mes: noviembre.');
    expect(
      frase([
        periodo('2026-09', 'VENCIDO'),
        periodo('2026-10', 'PARCIAL', 50_000_000),
        periodo('2026-11', 'VENCIDO'),
      ]),
    ).toBe('Debes 3 meses: septiembre, octubre y noviembre.');
  });

  it('debe meses y además tiene uno en revisión', () => {
    expect(frase([periodo('2026-11', 'VENCIDO'), periodo('2026-12', 'EN_REVISION')])).toBe(
      'Debes 1 mes: noviembre. Diciembre está por revisar.',
    );
  });

  it('pagado en parte: cuando es lo único que debe', () => {
    expect(frase([periodo('2026-11', 'PAGADO'), periodo('2026-12', 'PARCIAL', 50_000_000)])).toBe(
      'Diciembre está pagado en parte.',
    );
  });

  it('un mes de otro año lleva el año', () => {
    expect(frase([periodo('2025-12', 'VENCIDO'), periodo('2026-01', 'VENCIDO')])).toBe(
      'Debes 2 meses: diciembre de 2025 y enero.',
    );
  });

  it('solo por pagar: no debe nada', () => {
    expect(frase([periodo('2026-12', 'PENDIENTE')])).toBe('No debes ningún mes.');
  });

  it('programado: cuándo empieza y que no hay cobros', () => {
    expect(
      fraseDeMisPagos({
        estadoContrato: 'PROGRAMADO',
        fechaInicio: '2027-01-01T00:00:00.000Z',
        periodos: [],
        hoy: HOY,
      }),
    ).toBe('Tu contrato empieza el 1 de enero de 2027. Todavía no hay cobros.');
  });

  it('sin períodos: todavía no hay cobros', () => {
    expect(frase([])).toBe('Todavía no hay cobros.');
  });
});

describe('titularDeMisPagos', () => {
  const titular = (
    periodos: PeriodoCuenta[],
    puntualidad?: { a_tiempo: number; total: number } | null,
  ) =>
    titularDeMisPagos({
      estadoContrato: 'ACTIVO',
      fechaInicio: '2025-10-01T00:00:00.000Z',
      periodos,
      hoy: HOY,
      puntualidad,
    });

  it('con deuda manda la deuda, aunque haya puntualidad', () => {
    expect(
      titular([periodo('2026-10', 'VENCIDO'), periodo('2026-11', 'PARCIAL', 50_000_000)], {
        a_tiempo: 6,
        total: 6,
      }),
    ).toEqual({ titulo: 'Debes 2 meses', bajada: 'Son $2.100.000 en total' });
    expect(titular([periodo('2026-11', 'VENCIDO')])).toEqual({
      titulo: 'Debes noviembre',
      bajada: 'Son $1.300.000',
    });
    expect(titular([periodo('2025-12', 'PARCIAL', 100_000_000)])).toEqual({
      titulo: 'Te falta una parte de diciembre de 2025',
      bajada: 'Son $300.000',
    });
  });

  it('al día: la puntualidad del servidor y lo aprobado en todo el contrato', () => {
    const pagados = [periodo('2025-12', 'PAGADO'), periodo('2026-11', 'PAGADO')];
    expect(titular(pagados, { a_tiempo: 6, total: 6 })).toEqual({
      titulo: 'Has pagado 6 meses a tiempo',
      bajada: 'Van $2.600.000 en este contrato',
    });
    expect(titular(pagados, { a_tiempo: 8, total: 9 }).titulo).toBe(
      'Has pagado 8 de 9 meses a tiempo',
    );
    expect(titular(pagados, { a_tiempo: 1, total: 1 }).titulo).toBe('Has pagado 1 mes a tiempo');
  });

  it('sin puntualidad, en cero o sin pagos a tiempo no se afirma nada de eso', () => {
    for (const p of [undefined, null, { a_tiempo: 0, total: 0 }, { a_tiempo: 0, total: 3 }]) {
      expect(titular([periodo('2026-11', 'PAGADO')], p).titulo).toBe('Al día hasta noviembre');
    }
  });

  it('sin nada aprobado no hay cifra', () => {
    expect(titular([periodo('2026-12', 'PENDIENTE')])).toEqual({
      titulo: 'No debes ningún mes',
      bajada: undefined,
    });
  });
});
