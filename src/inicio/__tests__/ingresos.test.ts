// Meses y título del rango de Ingresos v5: solo los meses que trae `anio.meses`, sin ceros inventados.
import { ventanaDeIngresos } from '../../panel/ingresos';
import { panelEjemplo } from '../../pruebas/datosPanel';
import { mesesDelAnio, mesesDelRango, textoComparacion, tituloDelRango } from '../ingresos';

const mes = (m: string, actual: number) => ({
  mes: m,
  actual_centavos: actual,
  anterior_centavos: actual / 2,
});

const MARZO = panelEjemplo({
  mes: '2026-03',
  // La tendencia trae meses del año anterior: la pantalla no los usa.
  tendencia: ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03'].map((m) => ({
    mes: m,
    ingresos_centavos: 999,
  })),
  anio: {
    anio: 2026,
    meses: [mes('2026-02', 200), mes('2026-01', 100), mes('2026-03', 300)],
    total_actual_centavos: 600,
    total_anterior_centavos: 300,
    variacion_porcentual: 100,
  },
});

describe('mesesDelAnio', () => {
  it('solo los meses de anio.meses, en orden, con el mes en curso marcado', () => {
    expect(mesesDelAnio(MARZO)).toEqual([
      { mes: '2026-01', ingresosCentavos: 100, anteriorCentavos: 50, enCurso: false },
      { mes: '2026-02', ingresosCentavos: 200, anteriorCentavos: 100, enCurso: false },
      { mes: '2026-03', ingresosCentavos: 300, anteriorCentavos: 150, enCurso: true },
    ]);
  });

  it('el título dice el rango real, aunque se pidan más meses de los que hay', () => {
    const serie = mesesDelAnio(MARZO);
    expect(tituloDelRango(ventanaDeIngresos(serie, 6))).toBe('ene – mar 2026');
    expect(tituloDelRango(ventanaDeIngresos(serie, 12))).toBe('ene – mar 2026');
    expect(tituloDelRango(ventanaDeIngresos(serie, 1))).toBe('mar 2026');
    expect(tituloDelRango([])).toBe('');
  });

  it('un rango que cruza de año dice los dos', () => {
    const m = (v: string) => ({ mes: v, ingresosCentavos: 0, anteriorCentavos: null, enCurso: false });
    expect(tituloDelRango([m('2025-11'), m('2026-01')])).toBe('nov 2025 – ene 2026');
  });
});

describe('mesesDelRango', () => {
  it('3 y 6 meses salen de la tendencia y cruzan de año; anio.meses manda cuando tiene el mes', () => {
    const seis = mesesDelRango(MARZO, 6);
    expect(seis.map((m) => m.mes)).toEqual([
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
    expect(seis[0]).toEqual({
      mes: '2025-10',
      ingresosCentavos: 999,
      anteriorCentavos: null,
      enCurso: false,
    });
    expect(seis[5]).toEqual({
      mes: '2026-03',
      ingresosCentavos: 300,
      anteriorCentavos: 150,
      enCurso: true,
    });
    expect(mesesDelRango(MARZO, 3).map((m) => m.mes)).toEqual(['2026-01', '2026-02', '2026-03']);
  });

  it('el año usa solo anio.meses', () => {
    expect(mesesDelRango(MARZO, 'anio')).toEqual(mesesDelAnio(MARZO));
  });
});

describe('textoComparacion', () => {
  it('variación y total del mismo tramo, del servidor', () => {
    expect(textoComparacion(MARZO.anio)).toBe('+100% frente a $ 3 del mismo tramo de 2025');
    expect(
      textoComparacion({ ...MARZO.anio, variacion_porcentual: -8, total_anterior_centavos: 11_000_000 }),
    ).toBe('−8% frente a $ 110.000 del mismo tramo de 2025');
  });

  it('sin variación del servidor no inventa la comparación', () => {
    expect(textoComparacion({ ...MARZO.anio, variacion_porcentual: null })).toBe(
      'Sin dato para comparar con 2025',
    );
  });
});
