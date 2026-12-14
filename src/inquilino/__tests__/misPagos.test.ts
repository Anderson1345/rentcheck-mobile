// «Mis pagos» del inquilino (v5, RD5-8d): la frase de resumen y las cifras. Puras: reciben «hoy».
import type { PeriodoCuenta } from '../../api/contratos';
import {
  aprobadoDelAnio,
  fraseDeMisPagos,
  proximaFechaLimite,
  puntualidadEnCifra,
} from '../misPagos';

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
      'Al día hasta noviembre. Diciembre está en revisión.',
    );
  });

  it('en revisión sin meses pagados', () => {
    expect(frase([periodo('2026-12', 'EN_REVISION')])).toBe('Diciembre está en revisión.');
  });

  it('no salta un mes sin resolver para decir «al día hasta»', () => {
    expect(
      frase([
        periodo('2026-09', 'PAGADO'),
        periodo('2026-10', 'EN_REVISION'),
        periodo('2026-11', 'PAGADO'),
      ]),
    ).toBe('Al día hasta septiembre. Octubre está en revisión.');
  });

  it('varios meses en revisión', () => {
    expect(frase([periodo('2026-11', 'EN_REVISION'), periodo('2026-12', 'EN_REVISION')])).toBe(
      'Noviembre y diciembre están en revisión.',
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
      'Debes 1 mes: noviembre. Diciembre está en revisión.',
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

describe('aprobadoDelAnio', () => {
  it('suma lo aprobado solo de los períodos del año en curso, también los parciales', () => {
    expect(
      aprobadoDelAnio(
        [
          periodo('2025-11', 'PAGADO', 999_000_000),
          periodo('2025-12', 'PAGADO', 999_000_000),
          periodo('2026-01', 'PAGADO', 130_000_000),
          periodo('2026-02', 'PARCIAL', 40_000_000),
          periodo('2026-03', 'VENCIDO'),
        ],
        HOY,
      ),
    ).toEqual({ anio: '2026', centavos: 170_000_000 });
  });

  it('sin períodos del año en curso no hay cifra', () => {
    expect(aprobadoDelAnio([periodo('2025-12', 'PAGADO')], HOY)).toBeNull();
    expect(aprobadoDelAnio([], HOY)).toBeNull();
  });
});

describe('proximaFechaLimite', () => {
  it('la del primer período pendiente; sin pendientes, no hay', () => {
    expect(
      proximaFechaLimite([
        periodo('2027-01', 'PENDIENTE'),
        periodo('2026-12', 'PENDIENTE'),
        periodo('2026-11', 'VENCIDO'),
      ]),
    ).toBe('2026-12-05T00:00:00.000Z');
    expect(proximaFechaLimite([periodo('2026-11', 'PAGADO')])).toBeNull();
  });
});

describe('puntualidadEnCifra', () => {
  it('las mismas reglas que tenía el Inicio: la del servidor y solo con total mayor que 0', () => {
    expect(puntualidadEnCifra({ a_tiempo: 8, total: 9 })).toBe('8 de 9');
    expect(puntualidadEnCifra({ a_tiempo: 0, total: 3 })).toBe('0 de 3');
    expect(puntualidadEnCifra({ a_tiempo: 0, total: 0 })).toBeNull();
    expect(puntualidadEnCifra(undefined)).toBeNull();
    expect(puntualidadEnCifra(null)).toBeNull();
  });
});
