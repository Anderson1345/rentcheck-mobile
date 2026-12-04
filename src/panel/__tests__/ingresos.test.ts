// Serie de ingresos de la pantalla Ingresos (RD2): solo reorganiza lo que ya entrega el Panel.
import type { PanelArrendador } from '../../api/panel';
import { panelEjemplo } from '../../pruebas/datosPanel';
import {
  barrasDeIngresos,
  etiquetaMesGrafica,
  serieDeIngresos,
  tituloDelMes,
  ventanaDeIngresos,
} from '../ingresos';

const M = 100_000_000;
const mensual = (mes: string, actual: number, anterior: number) => ({
  mes,
  actual_centavos: actual * M,
  anterior_centavos: anterior * M,
});

/** Mes en curso: 2026-10 (12 meses de datos con el año; los 6 últimos también en `tendencia`). */
function panel(extra: Partial<PanelArrendador> = {}): PanelArrendador {
  return panelEjemplo({
    mes: '2026-10',
    calculado_para: '2026-10-02',
    tendencia: [
      { mes: '2026-05', ingresos_centavos: 17 * M },
      { mes: '2026-06', ingresos_centavos: 18 * M },
      { mes: '2026-07', ingresos_centavos: 19 * M },
      { mes: '2026-08', ingresos_centavos: 18 * M },
      { mes: '2026-09', ingresos_centavos: 19 * M },
      { mes: '2026-10', ingresos_centavos: 13 * M },
    ],
    anio: {
      anio: 2026,
      meses: [
        mensual('2026-01', 15, 13),
        mensual('2026-02', 16, 14),
        mensual('2026-03', 16, 14),
        mensual('2026-04', 15, 14),
        mensual('2026-05', 17, 15),
        mensual('2026-06', 18, 16),
        mensual('2026-07', 19, 16),
        mensual('2026-08', 18, 17),
        mensual('2026-09', 19, 16),
        mensual('2026-10', 13, 15),
      ],
      total_actual_centavos: 166 * M,
      total_anterior_centavos: 150 * M,
      variacion_porcentual: 10,
    },
    recaudo: {
      esperado_centavos: 20 * M,
      aprobado_centavos: 13 * M,
      en_revision_centavos: 4 * M,
      sin_reportar_centavos: 3 * M,
      contratos: 8,
    },
    ...extra,
  });
}

describe('serieDeIngresos', () => {
  it('une tendencia y año en una lista continua, del más antiguo al mes en curso, sin repetir meses', () => {
    const serie = serieDeIngresos(panel());
    expect(serie.map((m) => m.mes)).toEqual([
      '2026-01', '2026-02', '2026-03', '2026-04', '2026-05',
      '2026-06', '2026-07', '2026-08', '2026-09', '2026-10',
    ]);
    expect(serie.filter((m) => m.enCurso).map((m) => m.mes)).toEqual(['2026-10']);
  });

  it('manda el año cuando un mes está en ambos (trae además el mismo mes del año anterior)', () => {
    const serie = serieDeIngresos(panel());
    const mayo = serie.find((m) => m.mes === '2026-05');
    expect(mayo).toMatchObject({ ingresosCentavos: 17 * M, anteriorCentavos: 15 * M });
  });

  it('un mes que solo está en tendencia (cruce de año) queda sin año anterior, sin inventarlo', () => {
    const serie = serieDeIngresos(
      panel({
        mes: '2027-01',
        calculado_para: '2027-01-04',
        tendencia: [
          { mes: '2026-11', ingresos_centavos: 12 * M },
          { mes: '2026-12', ingresos_centavos: 14 * M },
          { mes: '2027-01', ingresos_centavos: 2 * M },
        ],
        anio: {
          anio: 2027,
          meses: [mensual('2027-01', 2, 1)],
          total_actual_centavos: 2 * M,
          total_anterior_centavos: M,
          variacion_porcentual: 100,
        },
      }),
    );
    expect(serie.map((m) => m.mes)).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(serie[0].anteriorCentavos).toBeNull();
    expect(serie[2]).toMatchObject({ enCurso: true, anteriorCentavos: M });
  });

  it('sin datos devuelve una lista vacía', () => {
    expect(serieDeIngresos(panelEjemplo())).toEqual([]);
  });
});

describe('ventanaDeIngresos', () => {
  const serie = serieDeIngresos(panel());
  it('los últimos N meses; con menos datos, los que haya', () => {
    expect(ventanaDeIngresos(serie, 3).map((m) => m.mes)).toEqual(['2026-08', '2026-09', '2026-10']);
    expect(ventanaDeIngresos(serie, 6)).toHaveLength(6);
    expect(ventanaDeIngresos(serie, 12)).toHaveLength(10);
    expect(ventanaDeIngresos([], 3)).toEqual([]);
  });
});

describe('barrasDeIngresos', () => {
  const p = panel();
  const ventana = ventanaDeIngresos(serieDeIngresos(p), 3);
  const barras = barrasDeIngresos(ventana, p.recaudo);

  it('lo aprobado es la caja real de cada mes', () => {
    expect(barras.map((b) => b.aprobadoCentavos)).toEqual([18 * M, 19 * M, 13 * M]);
    expect(barras.map((b) => b.clave)).toEqual(['2026-08', '2026-09', '2026-10']);
    expect(barras.map((b) => b.etiqueta)).toEqual(['Ago', 'Sep', 'Oct']);
  });

  it('en revisión y esperado solo en el mes en curso (el único con ese dato del servidor)', () => {
    expect(barras[0].enRevisionCentavos).toBeUndefined();
    expect(barras[0].esperadoCentavos).toBeUndefined();
    expect(barras[2]).toMatchObject({
      enCurso: true,
      enRevisionCentavos: 4 * M,
      esperadoCentavos: 20 * M,
    });
  });

  it('con recaudo esperado en cero no hay tramos ni contorno', () => {
    const sin = barrasDeIngresos(ventana, { ...p.recaudo, esperado_centavos: 0 });
    expect(sin[2].esperadoCentavos).toBeUndefined();
    expect(sin[2].enRevisionCentavos).toBeUndefined();
  });

  it('la descripción accesible dice el mes, lo aprobado y si está en curso', () => {
    expect(barras[0].descripcion).toBe('agosto: $ 18.000.000 aprobados');
    expect(barras[2].descripcion).toBe(
      'octubre: $ 13.000.000 aprobados, $ 4.000.000 en revisión y $ 20.000.000 esperados, mes en curso',
    );
  });
});

describe('etiquetas', () => {
  it('«2026-12» → «Dic» y el título del detalle', () => {
    expect(etiquetaMesGrafica('2026-12')).toBe('Dic');
    expect(etiquetaMesGrafica('2026-03')).toBe('Mar');
    const [mes] = ventanaDeIngresos(serieDeIngresos(panel()), 1);
    expect(tituloDelMes(mes)).toBe('octubre 2026 · en curso');
    expect(tituloDelMes({ ...mes, enCurso: false })).toBe('octubre 2026');
  });
});
