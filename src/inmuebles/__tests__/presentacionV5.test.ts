import { estadoInmuebleV5, ventanaOcupacionV5 } from '../presentacion';
import { resumenPeriodosUnidad } from '../periodosUnidad';
import { unidadEjemplo } from '../../pruebas/datosInmuebles';

describe('Presentación v5 de inmuebles', () => {
  it('distingue mora, al día, programada, libre y dato ausente', () => {
    expect(
      (['EN_MORA', 'AL_DIA', 'PROGRAMADA', 'LIBRE', null] as const).map(ventanaOcupacionV5),
    ).toEqual(['mora', 'pagado', 'sinReportar', 'fuera', null]);
  });

  it('cuenta saldo vencido y libres sin confundir programadas o datos ausentes', () => {
    const unidad = unidadEjemplo();
    expect(
      estadoInmuebleV5([
        { unidad, estado: 'EN_MORA' },
        { unidad, estado: 'LIBRE' },
      ]),
    ).toEqual({ texto: '1 con saldo vencido · 1 libre', alerta: true });
    expect(estadoInmuebleV5([{ unidad, estado: 'AL_DIA' }])?.texto).toBe('Al día');
    expect(estadoInmuebleV5([{ unidad, estado: 'LIBRE' }])?.texto).toBe('Sin contratos');
    expect(estadoInmuebleV5([{ unidad, estado: null }])).toBeNull();
    expect(estadoInmuebleV5([{ unidad, estado: 'PROGRAMADA' }])).toBeNull();
  });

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
