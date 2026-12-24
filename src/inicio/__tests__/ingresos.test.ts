// Meses y título del rango de Ingresos v5: solo los meses que trae `anio.meses`, sin ceros inventados.
import { type MesIngreso, ventanaDeIngresos } from '../../panel/ingresos';
import { panelEjemplo } from '../../pruebas/datosPanel';
import {
  comparacionDelAnio,
  comparacionDelMes,
  delAnioDelPanel,
  ingresosPorInmueble,
  mesesDeInmueble,
  mesesDelAnio,
  mesesDelRango,
  millonesCortos,
  pasoDelEje,
  promedioDeCerrados,
  rangoInicial,
  sinAnteriorVacio,
  tituloDelRango,
} from '../ingresos';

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

describe('con qué se compara (solo lo que da el servidor)', () => {
  const conVariacion = (variacion_porcentual: number | null) => ({ ...MARZO.anio, variacion_porcentual });
  const cerrado: MesIngreso = {
    mes: '2026-01',
    ingresosCentavos: 300_000_000,
    anteriorCentavos: 200_000_000,
    enCurso: false,
  };

  it('el año: el porcentaje del servidor, a la misma fecha del año anterior', () => {
    expect(comparacionDelAnio(conVariacion(20))).toEqual({
      destacado: '20 % más',
      resto: ' que a esta fecha en 2025',
      sube: true,
    });
    expect(comparacionDelAnio(conVariacion(-8))).toMatchObject({ destacado: '8 % menos', sube: false });
    expect(comparacionDelAnio(conVariacion(0))).toMatchObject({ destacado: 'Igual' });
    expect(comparacionDelAnio(conVariacion(null))).toBeNull();
  });

  it('contra un año casi vacío va la diferencia en pesos, no «4200 % más»', () => {
    const casiVacio = {
      ...conVariacion(4200),
      total_actual_centavos: 430_000_000,
      total_anterior_centavos: 10_000_000,
    };
    expect(comparacionDelAnio(casiVacio)).toEqual({
      destacado: '$4.200.000 más',
      resto: ' que a esta fecha en 2025',
      sube: true,
    });
    expect(comparacionDelAnio(conVariacion(200))).toMatchObject({ destacado: '200 % más' });
  });

  it('un mes cerrado: cuánta plata más o menos; en curso o sin dato, nada', () => {
    expect(comparacionDelMes(cerrado)).toEqual({
      destacado: '$1.000.000 más',
      resto: ' que hace un año',
      sube: true,
    });
    expect(comparacionDelMes({ ...cerrado, ingresosCentavos: 50_000_000 })).toMatchObject({
      destacado: '$1.500.000 menos',
      sube: false,
    });
    expect(comparacionDelMes({ ...cerrado, enCurso: true })).toBeNull();
    expect(comparacionDelMes({ ...cerrado, anteriorCentavos: null })).toBeNull();
  });

  it('si en todo el año anterior no hubo ingresos, no hay marca', () => {
    const vacio = panelEjemplo({
      ...MARZO,
      anio: {
        ...MARZO.anio,
        meses: MARZO.anio.meses.map((m) => ({ ...m, anterior_centavos: 0 })),
      },
    });
    expect(sinAnteriorVacio(vacio, mesesDelAnio(vacio)).map((m) => m.anteriorCentavos)).toEqual([
      null,
      null,
      null,
    ]);
    expect(sinAnteriorVacio(MARZO, mesesDelAnio(MARZO))[0].anteriorCentavos).toBe(50);
  });
});

describe('rango, eje y promedio', () => {
  const m = (ingresosCentavos: number, extra: Partial<MesIngreso> = {}): MesIngreso => ({
    mes: '2026-02',
    ingresosCentavos,
    anteriorCentavos: null,
    enCurso: false,
    ...extra,
  });

  it('en enero abre en 6 meses; el resto del año, en el año', () => {
    expect(rangoInicial(panelEjemplo({ mes: '2027-01' }))).toBe(6);
    expect(rangoInicial(panelEjemplo({ mes: '2027-02' }))).toBe('anio');
  });

  it('solo hay desglose si todos los meses son del año del Panel', () => {
    expect(delAnioDelPanel(MARZO, mesesDelRango(MARZO, 3))).toBe(true);
    expect(delAnioDelPanel(MARZO, mesesDelRango(MARZO, 6))).toBe(false);
    expect(delAnioDelPanel(MARZO, [])).toBe(false);
  });

  it.each([
    [0, 25_000_000],
    [50_000_000, 25_000_000],
    [50_000_100, 50_000_000],
    [985_000_000, 500_000_000],
    [1_100_000_000, 1_000_000_000],
    [30_000_000_000, 25_000_000_000],
  ])('el mayor %d cabe en dos pasos de %d', (mayor, paso) => {
    expect(pasoDelEje([m(mayor)])).toBe(paso);
  });

  it('la marca del año anterior también cabe', () => {
    expect(pasoDelEje([m(100, { anteriorCentavos: 985_000_000 })])).toBe(500_000_000);
  });

  it('las etiquetas del eje, cortas', () => {
    expect([0, 25_000_000, 250_000_000, 430_000_000, 1_000_000_000, 120_000_000_000].map(millonesCortos)).toEqual(
      ['$0', '$0,25 M', '$2,5 M', '$4,3 M', '$10 M', '$1.200 M'],
    );
  });

  it('el promedio es de los meses cerrados; con menos de dos no hay', () => {
    expect(promedioDeCerrados([m(100), m(300), m(1, { enCurso: true })])).toBe(200);
    expect(promedioDeCerrados([m(100), m(1, { enCurso: true })])).toBeNull();
  });

  it('un inmueble: sus meses, sin año anterior (el servidor no lo da)', () => {
    const inmueble = {
      inmueble_id: 'i1',
      direccion: 'Calle 1',
      unidades: 1,
      ocupadas: 1,
      ingresos_anio_centavos: 40,
      meses: [{ mes: '2026-02', ingresos_centavos: 40 }],
    };
    expect(mesesDeInmueble(mesesDelAnio(MARZO), inmueble).map((x) => [x.ingresosCentavos, x.anteriorCentavos])).toEqual([
      [0, null],
      [40, null],
      [0, null],
    ]);
  });
});

describe('ingresosPorInmueble', () => {
  const meses = Array.from({ length: 12 }, (_, i) =>
    mes(`2026-${String(i + 1).padStart(2, '0')}`, (i + 1) * 100),
  );
  const inmuebles = [1, 2].map((n) => ({
    inmueble_id: `i${n}`,
    direccion: `Inmueble ${n}`,
    unidades: 1,
    ocupadas: 1,
    ingresos_anio_centavos: n * 7800,
    meses: meses.map((m) => ({ mes: m.mes, ingresos_centavos: n * m.actual_centavos })),
  }));
  const diciembre = panelEjemplo({
    mes: '2026-12',
    anio: { ...MARZO.anio, meses },
    tendencia: inmuebles[0].meses.slice(-6),
  });

  it.each([
    [3, 'oct – dic 2026', [3300, 6600]],
    [6, 'jul – dic 2026', [5700, 11400]],
    ['anio', 'ene – dic 2026', [7800, 15600]],
  ] as const)('suma los meses del rango %s', (rango, titulo, totales) => {
    const resultado = ingresosPorInmueble(2026, mesesDelRango(diciembre, rango), inmuebles);
    expect(resultado.titulo).toBe(titulo);
    expect(resultado.filas.map((f) => f.centavos)).toEqual(totales);
  });

  it('si cruza de año, conserva el total anual de cada inmueble', () => {
    const resultado = ingresosPorInmueble(2026, mesesDelRango(MARZO, 6), inmuebles);
    expect(resultado.titulo).toBe('En 2026');
    expect(resultado.filas.map((f) => f.centavos)).toEqual([7800, 15600]);
  });
});
