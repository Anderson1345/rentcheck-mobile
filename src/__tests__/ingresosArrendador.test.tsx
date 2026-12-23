// Ingresos del arrendador (v6): el total del año y su comparación, 3 meses, 6 meses o este año como gráfica (tocar o
// arrastrar un mes cambia la cifra) o como lista, y lo de cada inmueble, que filtra. Todo sale del Panel del
// servidor (la API y el router son dobles); lo que el servidor no entrega no se dibuja. La mora vive en Pagos y la
// ocupación en Inmuebles.
import { RefreshControl } from 'react-native';
import { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import IngresosYCartera from '../../app/(arrendador)/ingresos';
import { ErrorSinConexion } from '../api/cliente';
import { MENSAJE_SIN_CONEXION } from '../api/errores';
import type { PanelArrendador } from '../api/panel';
import { crearToken } from '../pruebas/crearToken';
import { panelEjemplo, unidadOcupacion } from '../pruebas/datosPanel';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack, canGoBack: () => true }),
  useFocusEffect: () => undefined,
}));
jest.mock('../componentes/v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), patch: jest.fn(), post: jest.fn() },
}));

const INMUEBLES = [
  { id: 'i1', direccion: 'Inmueble 1', ciudad: 'Bogotá', foto_portada_url: 'https://fotos/i1.jpg' },
  { id: 'i2', direccion: 'Inmueble 2', ciudad: 'Bogotá', foto_portada_url: null },
];

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const M = 100_000_000;
const mensual = (mes: string, actual: number, anterior: number) => ({
  mes,
  actual_centavos: Math.round(actual * M),
  anterior_centavos: Math.round(anterior * M),
});

/** Mes en curso 2026-12; el servidor da el año completo hasta diciembre. */
const PANEL: PanelArrendador = panelEjemplo({
  mes: '2026-12',
  calculado_para: '2026-12-03',
  tendencia: ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map((mes, i) => ({
    mes,
    ingresos_centavos: (10 + i) * M,
  })),
  anio: {
    anio: 2026,
    meses: [
      mensual('2026-01', 8, 7),
      mensual('2026-02', 8.5, 7),
      mensual('2026-03', 9, 8),
      mensual('2026-04', 9, 8),
      mensual('2026-05', 9.5, 8),
      mensual('2026-06', 9.8, 9),
      mensual('2026-07', 10, 9),
      mensual('2026-08', 11, 9),
      mensual('2026-09', 12, 10),
      mensual('2026-10', 13, 10),
      mensual('2026-11', 14, 11),
      mensual('2026-12', 5.85, 12),
    ],
    total_actual_centavos: 130_650_000_00,
    total_anterior_centavos: 110 * M,
    variacion_porcentual: 12,
  },
  recaudo: {
    esperado_centavos: Math.round(10.1 * M),
    aprobado_centavos: Math.round(5.85 * M),
    en_revision_centavos: Math.round(2.4 * M),
    sin_reportar_centavos: Math.round(1.85 * M),
    contratos: 6,
  },
  ingresos_mes_centavos: Math.round(5.85 * M),
  por_inmueble: [1, 2, 3, 4, 5, 6, 7].map((n) => ({
    inmueble_id: `i${n}`,
    direccion: `Inmueble ${n}`,
    ingresos_anio_centavos: (8 - n) * 78 * M,
    unidades: 2,
    ocupadas: 1,
    meses: Array.from({ length: 12 }, (_, i) => ({
      mes: `2026-${String(i + 1).padStart(2, '0')}`,
      ingresos_centavos: (8 - n) * (i + 1) * M,
    })),
  })),
  mora: { contratos: 3, periodos: 4, total_centavos: 21 * M },
  morosos: [
    {
      contrato_id: 'm1',
      unidad: { id: 'u5', nombre: 'Apto 501' },
      inmueble: { id: 'i1', direccion: 'Los Almendros' },
      inquilino: { nombre: 'Andrés Villa' },
      periodos: 2,
      monto_centavos: 15 * M,
      dias_mora: 29,
      telefono: null,
      periodos_detalle: [],
      periodo_mas_antiguo: '2026-10-01',
    },
  ],
  ocupacion: {
    unidades: 3,
    ocupadas: 2,
    libres: 1,
    con_contrato_programado: 0,
    porcentaje: 67,
    unidades_detalle: [
      unidadOcupacion('Apto 101', 'i1', 'AL_DIA'),
      unidadOcupacion('Apto 102', 'i1', 'EN_MORA'),
      unidadOcupacion('Casa', 'i2', 'LIBRE'),
    ],
  },
});

function programar(panel: PanelArrendador | Error) {
  mockGet.mockImplementation(async (url: string) => {
    if (url === '/arrendadores/panel') {
      if (panel instanceof Error) throw panel;
      return panel;
    }
    if (url === '/inmuebles') return INMUEBLES;
    throw new Error(`ruta inesperada ${url}`);
  });
}
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 20));
  });
async function montar(panel: PanelArrendador | Error = PANEL) {
  programar(panel);
  const montado = await renderizarPantalla(<IngresosYCartera />, sesion);
  await esperar();
  return montado;
}

const barras = (raiz: ReactTestRenderer) =>
  raiz.root.findAll((n) => n.props.testID === 'barra-mes' && typeof n.props.onPress === 'function', {
    deep: false,
  });
const pestana = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'radio' &&
      typeof n.props.onPress === 'function' &&
      n.findAll((h) => h.props.children === etiqueta).length > 0,
  );
const porTestId = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);
const tocar = (n: ReactTestInstance) => act(async () => n.props.onPress());
/** «En 2026 has recibido $130.650.000»: la frase y la cifra de arriba. */
const cifra = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')
    .map((n) => n.props.accessibilityLabel as string | undefined)
    .find((e) => e !== undefined);
const textosEn = (raiz: ReactTestRenderer, testID: string) =>
  (porTestId(raiz, testID)[0]?.findAll((h) => typeof h.type === 'string') ?? [])
    .flatMap((h) => h.props.children)
    .filter((x): x is string => typeof x === 'string');
const leer = (n: ReactTestInstance | string): string =>
  typeof n === 'string' ? n : n.children.map(leer).join('');
const comparacion = (raiz: ReactTestRenderer) =>
  leer(porTestId(raiz, 'comparacion')[0]).replace('Ver todo', '');
const filaInmueble = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  )[0];
const inmueblesEnPantalla = (raiz: ReactTestRenderer) =>
  porTestId(raiz, 'fila-inmueble').map((f) => f.props.accessibilityLabel as string);

beforeEach(() => {
  mockGet.mockReset();
  mockPush.mockReset();
  mockBack.mockReset();
  mockReplace.mockReset();
});

/** Enero: el año solo trae un mes y la tendencia casi toda es del año pasado. */
const ENERO = panelEjemplo({
  mes: '2027-01',
  calculado_para: '2027-01-10',
  tendencia: ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'].map((mes, i) => ({
    mes,
    ingresos_centavos: i === 1 ? 0 : (i + 1) * M,
  })),
  anio: {
    anio: 2027,
    meses: [mensual('2027-01', 6, 8)],
    total_actual_centavos: 6 * M,
    total_anterior_centavos: 3 * M,
    variacion_porcentual: 100,
  },
  por_inmueble: [1, 2].map((n) => ({
    inmueble_id: `i${n}`,
    direccion: `Inmueble ${n}`,
    ingresos_anio_centavos: n * 2 * M,
    unidades: 1,
    ocupadas: 1,
    meses: [{ mes: '2027-01', ingresos_centavos: n * 2 * M }],
  })),
});

describe('gráfica de ingresos', () => {
  it('abre en «Este año»: el total, el porcentaje del servidor y una barra por mes, ninguna elegida', async () => {
    const { raiz } = await montar();
    expect(pestana(raiz, 'Este año').props.accessibilityState.checked).toBe(true);
    expect(cifra(raiz)).toBe('En 2026 has recibido $130.650.000');
    expect(comparacion(raiz)).toBe('12 % más que a esta fecha en 2025');
    expect(barras(raiz)).toHaveLength(12);
    expect(barras(raiz).some((b) => b.props.accessibilityState.selected)).toBe(false);
    expect(hayBoton(raiz, 'Ver todo')).toBe(false);
  });

  it('el eje en pesos cortos, la leyenda y las marcas del año anterior', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['$20 M', '$10 M', '$0', '2026', '2025', 'Promedio $10,3 M']),
    );
    expect(porTestId(raiz, 'marca-anterior')).toHaveLength(12);
    // Doce meses: solo la inicial; con seis cabe el nombre corto.
    expect(textosDe(raiz)).not.toContain('dic');
    await tocar(pestana(raiz, '6 meses'));
    expect(textosDe(raiz)).toContain('dic');
  });

  it('3 y 6 meses: lo recibido en esos meses, sin una comparación que el servidor no da', async () => {
    const { raiz } = await montar();
    await tocar(pestana(raiz, '3 meses'));
    expect(barras(raiz)).toHaveLength(3);
    expect(cifra(raiz)).toBe('En los últimos 3 meses $32.850.000');
    expect(comparacion(raiz)).toBe('oct – dic 2026');
    await tocar(pestana(raiz, '6 meses'));
    expect(barras(raiz)).toHaveLength(6);
    expect(cifra(raiz)).toBe('En los últimos 6 meses $65.850.000');
  });

  it('tocar un mes cerrado cambia la cifra, la diferencia y de dónde salió; «Ver todo» vuelve', async () => {
    const { raiz } = await montar();
    await tocar(barras(raiz)[10]);
    expect(barras(raiz)[10].props.accessibilityState.selected).toBe(true);
    expect(cifra(raiz)).toBe('Noviembre de 2026 $14.000.000');
    expect(comparacion(raiz)).toBe('$3.000.000 más que hace un año');
    expect(textosDe(raiz)).toContain('De dónde salió en noviembre');
    expect(inmueblesEnPantalla(raiz)[0]).toBe('Inmueble 1, $77.000.000');
    expect(porTestId(raiz, 'mes-en-curso')).toHaveLength(0);
    await tocar(botonDe(raiz, 'Ver todo'));
    expect(cifra(raiz)).toBe('En 2026 has recibido $130.650.000');
    expect(textosDe(raiz)).toContain('Por inmueble');
  });

  it('tocar el mes elegido lo suelta, y cambiar de período también', async () => {
    const { raiz } = await montar();
    await tocar(barras(raiz)[10]);
    await tocar(barras(raiz)[10]);
    expect(cifra(raiz)).toMatch(/^En 2026/);
    await tocar(barras(raiz)[10]);
    await tocar(pestana(raiz, '3 meses'));
    expect(cifra(raiz)).toMatch(/^En los últimos 3 meses/);
  });

  it('el mes en curso no se compara como si estuviera completo; dice por revisar, falta y esperado', async () => {
    const { raiz } = await montar();
    await tocar(barras(raiz)[11]);
    expect(cifra(raiz)).toBe('Diciembre de 2026 $5.850.000');
    expect(comparacion(raiz)).toBe('El mes va en curso. Hace un año fueron $12.000.000.');
    expect(textosEn(raiz, 'mes-en-curso')).toEqual([
      'Por revisar',
      '$2.400.000',
      'Falta',
      '$1.850.000',
      'Esperas este mes',
      '$10.100.000',
    ]);
  });

  it('arrastrar de lado recorre los meses; hacia abajo no captura el gesto (la pantalla se desplaza)', async () => {
    const { raiz } = await montar();
    const zona = raiz.root.find(
      (n) => n.props.testID === 'zona-grafica' && typeof n.type === 'string',
    ).props;
    const e = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } });
    expect(zona.onStartShouldSetResponderCapture(e(100, 100))).toBe(false);
    expect(zona.onMoveShouldSetResponderCapture(e(103, 130))).toBe(false);
    expect(zona.onMoveShouldSetResponderCapture(e(105, 100))).toBe(false);
    expect(zona.onMoveShouldSetResponderCapture(e(130, 104))).toBe(true);
  });
});

describe('lo que el servidor no da no se muestra', () => {
  it('en enero abre en 6 meses; un mes del año pasado no trae desglose ni comparación', async () => {
    const { raiz } = await montar(ENERO);
    expect(pestana(raiz, '6 meses').props.accessibilityState.checked).toBe(true);
    expect(barras(raiz)).toHaveLength(6);
    expect(comparacion(raiz)).toBe('ago 2026 – ene 2027');
    // Por inmueble solo se sabe lo del año del Panel, y lo dice.
    expect(textosDe(raiz)).toContain('Por inmueble en 2027');
    await tocar(barras(raiz)[4]);
    expect(cifra(raiz)).toBe('Diciembre de 2026 $5.000.000');
    expect(comparacion(raiz)).toBe('');
    expect(porTestId(raiz, 'por-inmueble')).toHaveLength(0);
    // Enero sí es del año: con su desglose y su marca.
    await tocar(barras(raiz)[5]);
    expect(textosDe(raiz)).toContain('De dónde salió en enero');
    expect(comparacion(raiz)).toBe('El mes va en curso. Hace un año fueron $8.000.000.');
  });

  it('en enero, tocar un inmueble pasa al año, que es de lo que hay desglose', async () => {
    const { raiz } = await montar(ENERO);
    await tocar(filaInmueble(raiz, 'Inmueble 2, $4.000.000'));
    expect(pestana(raiz, 'Este año').props.accessibilityState.checked).toBe(true);
    expect(cifra(raiz)).toBe('Inmueble 2. En 2027 has recibido $4.000.000');
    // Volver a un rango que cruza de año suelta el filtro.
    await tocar(pestana(raiz, '6 meses'));
    expect(cifra(raiz)).toMatch(/^En los últimos 6 meses/);
  });

  it('con menos meses de datos que el período, dibuja los que hay (sin inventar)', async () => {
    const { raiz } = await montar(
      panelEjemplo({
        mes: '2026-02',
        calculado_para: '2026-02-10',
        tendencia: [
          { mes: '2025-12', ingresos_centavos: 9 * M },
          { mes: '2026-01', ingresos_centavos: 3 * M },
          { mes: '2026-02', ingresos_centavos: 4 * M },
        ],
        anio: {
          anio: 2026,
          meses: [mensual('2026-01', 3, 2), mensual('2026-02', 4, 2)],
          total_actual_centavos: 7 * M,
          total_anterior_centavos: 4 * M,
          variacion_porcentual: 75,
        },
      }),
    );
    expect(barras(raiz)).toHaveLength(2);
    await tocar(pestana(raiz, '6 meses'));
    expect(barras(raiz)).toHaveLength(3);
    expect(cifra(raiz)).toBe('En los últimos 3 meses $16.000.000');
    expect(comparacion(raiz)).toBe('dic 2025 – feb 2026');
  });

  it('sin ingresos el año anterior: ni marca, ni porcentaje, ni diferencia', async () => {
    const { raiz } = await montar({
      ...PANEL,
      anio: {
        ...PANEL.anio,
        meses: PANEL.anio.meses.map((m) => ({ ...m, anterior_centavos: 0 })),
        total_anterior_centavos: 0,
        variacion_porcentual: null,
      },
    });
    expect(comparacion(raiz)).toBe('');
    expect(porTestId(raiz, 'marca-anterior')).toHaveLength(0);
    expect(textosDe(raiz)).not.toContain('2025');
    expect(textosDe(raiz).join(' ')).not.toContain('%');
    await tocar(barras(raiz)[10]);
    expect(comparacion(raiz)).toBe('');
  });

  it('arrendador nuevo en cero: sin barras inventadas y sin inmuebles', async () => {
    const { raiz } = await montar(panelEjemplo());
    expect(barras(raiz)).toHaveLength(0);
    expect(textosDe(raiz)).toContain('Aún no hay ingresos para mostrar');
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(0);
  });
});

describe('lista e inmuebles', () => {
  const filasMes = (raiz: ReactTestRenderer) =>
    porTestId(raiz, 'fila-mes').map((f) => f.props.accessibilityLabel as string);

  it('«Ver como lista»: un renglón por mes, del más nuevo al más antiguo, con el año anterior; y se vuelve', async () => {
    const { raiz } = await montar();
    await tocar(pestana(raiz, '6 meses'));
    await tocar(botonDe(raiz, 'Ver como lista'));
    expect(barras(raiz)).toHaveLength(0);
    expect(filasMes(raiz)).toEqual([
      'Diciembre, en curso: $5.850.000; $12.000.000 en 2025',
      'Noviembre: $14.000.000; $11.000.000 en 2025',
      'Octubre: $13.000.000; $10.000.000 en 2025',
      'Septiembre: $12.000.000; $10.000.000 en 2025',
      'Agosto: $11.000.000; $9.000.000 en 2025',
      'Julio: $10.000.000; $9.000.000 en 2025',
    ]);
    await tocar(botonDe(raiz, 'Ver como gráfica'));
    expect(barras(raiz)).toHaveLength(6);
  });

  it('si el rango cruza de año, cada renglón dice el suyo, con sus ceros reales', async () => {
    const { raiz } = await montar(ENERO);
    await tocar(botonDe(raiz, 'Ver como lista'));
    expect(filasMes(raiz)).toEqual([
      'Enero de 2027, en curso: $6.000.000; $8.000.000 en 2026',
      'Diciembre de 2026: $5.000.000',
      'Noviembre de 2026: $4.000.000',
      'Octubre de 2026: $3.000.000',
      'Septiembre de 2026: $0',
      'Agosto de 2026: $1.000.000',
    ]);
  });

  it('por inmueble: lo de los meses que se ven, máximo 5 y «Ver todos» despliega el resto', async () => {
    const { raiz } = await montar();
    expect(inmueblesEnPantalla(raiz)).toHaveLength(5);
    expect(inmueblesEnPantalla(raiz)[0]).toBe('Inmueble 1, $546.000.000');
    await tocar(pestana(raiz, '6 meses'));
    expect(inmueblesEnPantalla(raiz)[0]).toBe('Inmueble 1, $399.000.000');
    await tocar(pestana(raiz, '3 meses'));
    expect(inmueblesEnPantalla(raiz)[0]).toBe('Inmueble 1, $231.000.000');
    expect(
      raiz.root.findAll((n) => n.props.source?.uri === 'https://fotos/i1.jpg').length,
    ).toBeGreaterThan(0);
    await tocar(botonDe(raiz, 'Ver todos'));
    expect(inmueblesEnPantalla(raiz)).toHaveLength(7);
    expect(hayBoton(raiz, 'Ver todos')).toBe(false);
  });

  it('tocar un inmueble deja ver solo ese, sin año anterior; tocarlo otra vez vuelve', async () => {
    const { raiz } = await montar();
    await tocar(filaInmueble(raiz, 'Inmueble 1, $546.000.000'));
    expect(cifra(raiz)).toBe('Inmueble 1. En 2026 has recibido $546.000.000');
    expect(comparacion(raiz)).toBe('Solo este inmueble');
    expect(porTestId(raiz, 'marca-anterior')).toHaveLength(0);
    await tocar(barras(raiz)[10]);
    expect(cifra(raiz)).toBe('Inmueble 1. Noviembre de 2026 $77.000.000');
    await tocar(filaInmueble(raiz, 'Inmueble 1, $77.000.000'));
    expect(cifra(raiz)).toBe('Noviembre de 2026 $14.000.000');
  });

  it('dice qué se cuenta y de cuándo son los datos; la mora y la ocupación viven en otra parte', async () => {
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t).toContain(
      'Son pagos aprobados, según la fecha en que el inquilino dice haber pagado. Datos del 3 dic. 2026',
    );
    expect(t).not.toContain('Andrés Villa');
    expect(t.join(' ')).not.toMatch(/mora|ocupaci/i);
  });
});

describe('navegación, carga y error', () => {
  it('«Volver» vuelve atrás', async () => {
    const { raiz } = await montar();
    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Volver' && !!n.props.onPress)
        .props.onPress(),
    );
    expect(mockBack).toHaveBeenCalled();
  });

  it('mientras carga: esqueleto, sin cifras ni pestañas', async () => {
    mockGet.mockImplementation(() => new Promise(() => undefined));
    const { raiz } = await renderizarPantalla(<IngresosYCartera />, sesion);
    expect(
      raiz.root.findAll((n) => n.props.accessibilityLabel === 'Cargando').length,
    ).toBeGreaterThan(0);
    expect(textosDe(raiz)).not.toContain('3 meses');
  });

  it('error: mensaje y «Reintentar», que vuelve a pedir el Panel', async () => {
    programar(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<IngresosYCartera />, sesion);
    await esperar();
    expect(textosDe(raiz)).toContain(MENSAJE_SIN_CONEXION);
    programar(PANEL);
    await act(async () => botonDe(raiz, 'Reintentar').props.onPress());
    await esperar();
    expect(barras(raiz)).toHaveLength(12);
  });

  it('pull-to-refresh vuelve a pedir el Panel', async () => {
    const { raiz } = await montar();
    const antes = mockGet.mock.calls.length;
    await act(async () => {
      await raiz.root.findByType(RefreshControl).props.onRefresh();
    });
    expect(mockGet.mock.calls.length).toBeGreaterThan(antes);
  });
});
