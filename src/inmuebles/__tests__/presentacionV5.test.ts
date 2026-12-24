import { resumenPeriodosUnidad } from '../periodosUnidad';

describe('Lo que debe una unidad', () => {
  it('solo suma lo que falta en los períodos vencidos y parciales y elige el próximo', () => {
    const armar = (
      mes: number,
      estado: 'VENCIDO' | 'PARCIAL' | 'PENDIENTE' | 'PAGADO',
      aprobado = 0,
    ) => ({
      periodo: `2030-0${mes}-01`,
      fechaLimite: `2030-0${mes}-05`,
      canonVigenteCentavos: 100_000_000,
      montoAprobadoCentavos: aprobado,
      estado,
    });
    const r = resumenPeriodosUnidad([
      armar(5, 'PENDIENTE'),
      armar(2, 'PARCIAL', 75_000_000),
      armar(1, 'VENCIDO'),
      armar(4, 'PENDIENTE'),
      armar(3, 'PAGADO', 100_000_000),
    ]);
    expect(r.saldoCentavos).toBe(125_000_000);
    expect(r.vencidos.map((p) => p.periodo)).toEqual(['2030-01-01', '2030-02-01']);
    expect(r.proximo?.periodo).toBe('2030-04-01');
  });
});
