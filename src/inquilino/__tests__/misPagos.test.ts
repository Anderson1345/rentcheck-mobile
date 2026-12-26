// «Mis pagos» del inquilino (v6, pantalla 74): lo que dice la cabecera y la puntualidad. Puras: reciben «hoy».
import type { PeriodoCuenta } from '../../api/contratos';
import { textoPuntualidad, titularDeMisPagos } from '../misPagos';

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

const titular = (periodos: PeriodoCuenta[]) =>
  titularDeMisPagos({
    estadoContrato: 'ACTIVO',
    fechaInicio: '2025-10-01T00:00:00.000Z',
    periodos,
    hoy: HOY,
  });

describe('titularDeMisPagos', () => {
  it('al día: lo dice, y que cada mes se puede tocar', () => {
    expect(titular([periodo('2026-10', 'PAGADO'), periodo('2026-11', 'PAGADO')])).toEqual({
      titulo: 'Vas al día',
      bajada: 'Toca un mes para ver su recibo',
    });
  });

  it('solo por pagar: no debe nada, y todavía no hay recibos', () => {
    expect(titular([periodo('2026-12', 'PENDIENTE')])).toEqual({
      titulo: 'Vas al día',
      bajada: 'Toca un mes para ver cómo va',
    });
  });

  it('dice qué meses se revisan', () => {
    expect(titular([periodo('2026-12', 'EN_REVISION'), periodo('2026-11', 'PAGADO')]).bajada).toBe(
      'Diciembre está por revisar',
    );
    expect(
      titular([periodo('2026-12', 'EN_REVISION'), periodo('2026-11', 'EN_REVISION')]).bajada,
    ).toBe('Noviembre y diciembre están por revisar');
  });

  it('debe meses: los cuenta y los nombra, en segunda persona y sin cifras', () => {
    expect(titular([periodo('2026-11', 'VENCIDO')])).toEqual({
      titulo: 'Debes noviembre',
      bajada: 'Toca el mes para pagarlo',
    });
    expect(
      titular([
        periodo('2026-09', 'PAGADO'),
        periodo('2026-10', 'PARCIAL', 50_000_000),
        periodo('2026-11', 'VENCIDO'),
        periodo('2026-12', 'EN_REVISION'),
      ]),
    ).toEqual({ titulo: 'Debes 2 meses', bajada: 'Octubre y noviembre' });
  });

  it('con más de cuatro no los nombra', () => {
    const cinco = ['07', '08', '09', '10', '11'].map((m) => periodo(`2026-${m}`, 'VENCIDO'));
    expect(titular(cinco)).toEqual({ titulo: 'Debes 5 meses', bajada: 'Toca un mes para pagarlo' });
  });

  it('pagado en parte, cuando es lo único que debe; un mes de otro año lleva el año', () => {
    expect(titular([periodo('2025-12', 'PARCIAL', 100_000_000)]).titulo).toBe(
      'Te falta una parte de diciembre de 2025',
    );
    expect(titular([periodo('2025-12', 'VENCIDO'), periodo('2026-01', 'VENCIDO')]).bajada).toBe(
      'Diciembre de 2025 y enero',
    );
  });

  it('programado: cuándo empieza y que no hay cobros; sin meses, que todavía no hay', () => {
    expect(
      titularDeMisPagos({
        estadoContrato: 'PROGRAMADO',
        fechaInicio: '2027-01-01T00:00:00.000Z',
        periodos: [],
        hoy: HOY,
      }),
    ).toEqual({
      titulo: 'Tu contrato empieza el 1 de enero de 2027',
      bajada: 'Todavía no hay cobros',
    });
    expect(titular([])).toEqual({ titulo: 'Todavía no hay cobros' });
  });
});

describe('textoPuntualidad', () => {
  it('la del servidor', () => {
    expect(textoPuntualidad({ a_tiempo: 6, total: 6 })).toBe('Has pagado 6 meses a tiempo');
    expect(textoPuntualidad({ a_tiempo: 8, total: 9 })).toBe('Has pagado 8 de 9 meses a tiempo');
    expect(textoPuntualidad({ a_tiempo: 1, total: 1 })).toBe('Has pagado 1 mes a tiempo');
  });

  it('sin ella, en cero o sin pagos a tiempo no se afirma nada', () => {
    for (const p of [undefined, null, { a_tiempo: 0, total: 0 }, { a_tiempo: 0, total: 3 }]) {
      expect(textoPuntualidad(p)).toBeNull();
    }
  });
});
