// Ingresos y cartera del arrendador (RD2): gráfica de 3, 6 o 12 meses, detalle del mes que se toca, lo que
// va del año, ingresos por inmueble, cartera en mora y ocupación por unidad. Todo sale del Panel del
// servidor (la API y el router son dobles); lo que el servidor no entrega no se dibuja.
import { RefreshControl } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import IngresosYCartera from '../../app/(arrendador)/ingresos';
import { ErrorSinConexion } from '../api/cliente';
import { MENSAJE_SIN_CONEXION } from '../api/errores';
import type { PanelArrendador } from '../api/panel';
import { crearToken } from '../pruebas/crearToken';
import { panelEjemplo, unidadOcupacion } from '../pruebas/datosPanel';
import { botonDe, renderizarPantalla, textosDe } from '../pruebas/pantallas';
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
    ingresos_anio_centavos: (8 - n) * 10 * M,
    unidades: 2,
    ocupadas: 1,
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
  raiz.root.findAll(
    (n) => n.props.testID === 'barra-periodo' && typeof n.props.onPress === 'function',
  );
const pestana = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'tab' &&
      typeof n.props.onPress === 'function' &&
      n.findAll((h) => h.props.children === etiqueta).length > 0,
  );
const porTestId = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);
const detalle = (raiz: ReactTestRenderer) =>
  porTestId(raiz, 'detalle-mes')[0]
    .findAll((h) => typeof h.type === 'string' && typeof h.props.children === 'string')
    .map((h) => h.props.children as string);

beforeEach(() => {
  mockGet.mockReset();
  mockPush.mockReset();
  mockBack.mockReset();
  mockReplace.mockReset();
});

describe('gráfica de ingresos', () => {
  it('abre en 6 meses, con el mes en curso seleccionado y su detalle', async () => {
    const { raiz } = await montar();
    expect(barras(raiz)).toHaveLength(6);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Ingresos y cartera', 'Millones de pesos · COP', 'Corte 3 dic. 2026']),
    );
    const sel = barras(raiz).map((b) => b.props.accessibilityState.selected);
    expect(sel).toEqual([false, false, false, false, false, true]);
    expect(detalle(raiz)).toEqual(expect.arrayContaining(['diciembre 2026 · en curso', '$ 5.850.000']));
    expect(textosDe(raiz)).toContain(' aprobados.');
  });

  it('las pestañas cambian a 3 o 12 meses (12: los meses con datos del servidor)', async () => {
    const { raiz } = await montar();
    await act(async () => pestana(raiz, '3 meses').props.onPress());
    expect(barras(raiz)).toHaveLength(3);
    await act(async () => pestana(raiz, '12 meses').props.onPress());
    expect(barras(raiz)).toHaveLength(12);
    expect(pestana(raiz, '12 meses').props.accessibilityState.selected).toBe(true);
  });

  it('con menos meses de datos que el período, dibuja los que hay (sin inventar)', async () => {
    const { raiz } = await montar(
      panelEjemplo({
        mes: '2026-02',
        calculado_para: '2026-02-10',
        tendencia: [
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
    await act(async () => pestana(raiz, '12 meses').props.onPress());
    expect(barras(raiz)).toHaveLength(2);
  });

  it('tocar una barra muestra su mes: sin revisión ni esperado en un mes cerrado, con el año anterior', async () => {
    const { raiz } = await montar();
    // Barras de los últimos 6 meses: jul, ago, sep, oct, nov, dic. Se toca noviembre.
    await act(async () => barras(raiz)[4].props.onPress());
    expect(barras(raiz)[4].props.accessibilityState.selected).toBe(true);
    const t = detalle(raiz);
    expect(t).toEqual(expect.arrayContaining(['noviembre 2026', '$ 14.000.000']));
    expect(t).not.toContain('En revisión');
    expect(t).not.toContain('Esperado del mes');
    expect(t).toEqual(expect.arrayContaining(['Noviembre de 2025', '$ 11.000.000']));
  });

  it('el mes en curso agrega lo que entrega el recaudo: en revisión, sin reportar y esperado', async () => {
    const { raiz } = await montar();
    expect(detalle(raiz)).toEqual(
      expect.arrayContaining([
        'En revisión',
        '$ 2.400.000',
        'Sin reportar',
        '$ 1.850.000',
        'Esperado del mes',
        '$ 10.100.000',
        'Diciembre de 2025',
        '$ 12.000.000',
      ]),
    );
  });

  it('cambiar de período vuelve a seleccionar el mes en curso', async () => {
    const { raiz } = await montar();
    await act(async () => barras(raiz)[4].props.onPress());
    await act(async () => pestana(raiz, '3 meses').props.onPress());
    expect(detalle(raiz)).toContain('diciembre 2026 · en curso');
  });
});

describe('año, inmuebles, cartera y ocupación', () => {
  it('lo que va del año: total, mismo tramo del año anterior y variación del servidor', async () => {
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Lo que va del año',
        'Ingresos 2026',
        '$ 130.650.000',
        'Mismo tramo de 2025',
        '$ 110.000.000',
        '↑ Frente a 2025',
        '+12%',
      ]),
    );
  });

  it('por inmueble: máximo 5 y «Ver todos» despliega el resto', async () => {
    const { raiz } = await montar();
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(5);
    const verTodos = () =>
      raiz.root.findAll(
        (n) =>
          n.props.accessibilityRole === 'link' &&
          n.findAll((h) => h.props.children === 'Ver todos').length > 0,
      );
    expect(verTodos().length).toBeGreaterThan(0);
    await act(async () => verTodos()[0].props.onPress());
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(7);
    expect(verTodos()).toHaveLength(0);
  });

  it('cartera en mora: total, contratos y períodos, quién debe y el acceso a contratos en mora', async () => {
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Cartera en mora',
        '$ 21.000.000',
        'Andrés Villa',
        'Apto 501 · Los Almendros · 29 días',
        '$ 15.000.000',
        'Se muestran 1 de 3 contratos, los de más deuda.',
      ]),
    );
    await act(async () => botonDe(raiz, 'Andrés Villa').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]', params: { id: 'm1' } });
    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Ver cartera' && !!n.props.onPress)
        .props.onPress(),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contratos-arrendador',
      params: { filtro: 'EN_MORA' },
    });
  });

  it('sin mora: «Nadie te debe»', async () => {
    const { raiz } = await montar({
      ...PANEL,
      morosos: [],
      mora: { contratos: 0, periodos: 0, total_centavos: 0 },
    });
    expect(textosDe(raiz)).toContain('Nadie te debe');
  });

  it('ocupación: una ventana por unidad con su estado, agrupadas por inmueble', async () => {
    const { raiz } = await montar();
    const unidades = porTestId(raiz, 'ventana-unidad').map((n) => n.props.accessibilityLabel);
    expect(unidades).toEqual(['Apto 101: al día', 'Apto 102: en mora', 'Casa: libre']);
    expect(porTestId(raiz, 'grupo-ocupacion')).toHaveLength(2);
    expect(textosDe(raiz)).toContain('2 de 3 unidades ocupadas · 67%');
  });

  it('arrendador nuevo en cero: sin barras inventadas, sin ingresos, nadie debe y sin unidades', async () => {
    const { raiz } = await montar(panelEjemplo());
    expect(barras(raiz)).toHaveLength(0);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Aún no hay ingresos para mostrar.',
        'Aún no hay ingresos este año',
        'Nadie te debe',
        'Aún no tienes unidades',
      ]),
    );
  });
});

describe('navegación, carga y error', () => {
  it('«← Panel» vuelve atrás', async () => {
    const { raiz } = await montar();
    await act(async () => botonDe(raiz, '← Panel').props.onPress());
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
    expect(barras(raiz)).toHaveLength(6);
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
