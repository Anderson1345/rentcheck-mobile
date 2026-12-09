// Panel del arrendador v2 «Ventanas encendidas» (RD2): encabezado, recaudo del mes, "Requiere tu acción"
// (comprobantes, mora y pendientes), "Tus fachadas", entrada del asistente, arrendador nuevo en cero,
// carga y error con reintento, y la insignia de la pestaña Pagos. La API y el router son dobles. Todo sale
// del servidor (el Panel no depende de la fecha de hoy). El año, los ingresos por inmueble y la ocupación
// por unidad pasaron a la pantalla Ingresos (ver ingresos.test.tsx).
import { RefreshControl } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import PanelArrendadorPantalla from '../../app/(arrendador)/(pestanas)/panel';
import LayoutPestanas from '../../app/(arrendador)/(pestanas)/_layout';
import { ErrorSinConexion } from '../api/cliente';
import { MENSAJE_SIN_CONEXION } from '../api/errores';
import type { PanelArrendador } from '../api/panel';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockEnfoques: (() => void)[] = [];
const mockNavegar = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  function Tabs({
    tabBar,
  }: {
    tabBar: (p: unknown) => unknown;
    children?: unknown;
    screenOptions?: unknown;
  }) {
    return tabBar({
      state: { routes: [{ name: 'panel' }], index: 0 },
      navigation: { navigate: mockNavegar },
    }) as never;
  }
  Tabs.Screen = function Screen() {
    return null;
  };
  return {
    Tabs,
    View,
    useRouter: () => ({
      push: mockPush,
      replace: jest.fn(),
      back: jest.fn(),
      canGoBack: () => true,
    }),
    useFocusEffect: (efecto: () => void) => {
      useEffect(() => {
        mockEnfoques.push(efecto);
        return efecto();
      }, [efecto]);
    },
  };
});
// Con «reducir movimiento» la cifra del recaudo muestra su valor final de una vez y las ventanas ya van encendidas.
jest.mock('../componentes/v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View: Vista } = jest.requireActual('react-native');
  return { Indicador: () => <Vista accessibilityLabel="Cargando" /> };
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

const MILLON = 100_000_000; // un millón de pesos, en centavos
/** Millones de pesos → centavos enteros (sin errores de coma flotante). */
const millones = (n: number) => Math.round(n * MILLON);

const unidad = (
  unidad_id: string,
  nombre: string,
  inmueble_id: string,
  inmueble_direccion: string,
  estado: 'EN_MORA' | 'AL_DIA' | 'PROGRAMADA' | 'LIBRE',
) => ({ unidad_id, nombre, inmueble_id, inmueble_direccion, estado });
const inmueble = (inmueble_id: string, direccion: string, ingresos: number) => ({
  inmueble_id,
  direccion,
  ingresos_anio_centavos: millones(ingresos),
  unidades: 2,
  ocupadas: 1,
});

const PANEL_COMPLETO: PanelArrendador = {
  mes: '2026-10',
  calculado_para: '2026-10-02',
  morosos: [
    {
      contrato_id: 'm1',
      unidad: { id: 'u5', nombre: 'Apto 501' },
      inmueble: { id: 'i1', direccion: 'Los Almendros' },
      inquilino: { nombre: 'Andrés Villa' },
      periodos: 2,
      monto_centavos: millones(1.5),
      dias_mora: 29,
      periodo_mas_antiguo: '2026-09-01',
    },
    {
      contrato_id: 'm2',
      unidad: { id: 'u9', nombre: 'Local 53' },
      inmueble: { id: 'i3', direccion: 'Calle 53' },
      inquilino: null,
      periodos: 2,
      monto_centavos: millones(0.6),
      dias_mora: 30,
      periodo_mas_antiguo: '2026-08-01',
    },
  ],
  anio: {
    anio: 2026,
    meses: [
      { mes: '2026-01', actual_centavos: millones(15), anterior_centavos: millones(13) },
      { mes: '2026-02', actual_centavos: millones(15.5), anterior_centavos: millones(14) },
      { mes: '2026-03', actual_centavos: millones(16), anterior_centavos: millones(14.5) },
      { mes: '2026-04', actual_centavos: millones(15), anterior_centavos: millones(14) },
      { mes: '2026-05', actual_centavos: millones(17), anterior_centavos: millones(15) },
      { mes: '2026-06', actual_centavos: millones(18.5), anterior_centavos: millones(16) },
      { mes: '2026-07', actual_centavos: millones(19), anterior_centavos: millones(16) },
      { mes: '2026-08', actual_centavos: millones(18), anterior_centavos: millones(17) },
      { mes: '2026-09', actual_centavos: millones(19.4), anterior_centavos: millones(16) },
      { mes: '2026-10', actual_centavos: millones(13.65), anterior_centavos: millones(15) },
    ],
    total_actual_centavos: millones(152.6),
    total_anterior_centavos: millones(136.2),
    variacion_porcentual: 12,
  },
  por_inmueble: [
    inmueble('i1', 'Los Almendros', 86.4),
    inmueble('i2', 'Casa Laureles', 42),
    inmueble('i3', 'Calle 53', 24.2),
    inmueble('i4', 'Diagonal 4', 10),
    inmueble('i5', 'Carrera 5', 5),
    inmueble('i6', 'Avenida 6', 1),
    inmueble('i7', 'Bodega 7', 0),
  ],
  ingresos_mes_centavos: millones(13.65),
  recaudo: {
    esperado_centavos: millones(17.6),
    aprobado_centavos: millones(13.65),
    en_revision_centavos: millones(3.35),
    sin_reportar_centavos: millones(0.6),
    contratos: 8,
  },
  ocupacion: {
    unidades: 8,
    ocupadas: 7,
    libres: 1,
    con_contrato_programado: 1,
    porcentaje: 88,
    unidades_detalle: [
      unidad('u1', 'Apto 101', 'i1', 'Los Almendros', 'EN_MORA'),
      unidad('u2', 'Apto 102', 'i1', 'Los Almendros', 'AL_DIA'),
      unidad('u3', 'Apto 103', 'i1', 'Los Almendros', 'PROGRAMADA'),
      unidad('u4', 'Apto 104', 'i1', 'Los Almendros', 'LIBRE'),
      unidad('u5', 'Apto 105', 'i1', 'Los Almendros', 'AL_DIA'),
      unidad('u6', 'Apto 106', 'i1', 'Los Almendros', 'AL_DIA'),
      unidad('u7', 'Casa', 'i2', 'Casa Laureles', 'AL_DIA'),
      unidad('u8', 'Casa 2', 'i2', 'Casa Laureles', 'AL_DIA'),
    ],
  },
  mora: { contratos: 2, periodos: 4, total_centavos: millones(21) },
  tendencia: [
    { mes: '2026-05', ingresos_centavos: millones(17) },
    { mes: '2026-06', ingresos_centavos: millones(18.5) },
    { mes: '2026-07', ingresos_centavos: millones(19) },
    { mes: '2026-08', ingresos_centavos: millones(18) },
    { mes: '2026-09', ingresos_centavos: millones(19.4) },
    { mes: '2026-10', ingresos_centavos: millones(13.65) },
  ],
  pendientes: {
    comprobantes_por_validar: 3,
    mantenimientos_pendientes: 2,
    solicitudes_abiertas: { total: 3, urgentes: 1 },
    contratos_por_vencer: {
      cantidad: 7,
      contratos: [
        {
          contrato_id: 'cv1',
          unidad: 'Casa Laureles',
          inmueble: 'Carrera 70 # 5-20',
          fecha_fin: '2026-10-25',
        },
        {
          contrato_id: 'cv2',
          unidad: 'Local 53',
          inmueble: 'Calle 53 # 20-10',
          fecha_fin: '2026-10-30',
        },
      ],
    },
    incrementos_disponibles: {
      cantidad: 2,
      contratos: [
        {
          contrato_id: 'ci1',
          unidad: 'Apto 303',
          inmueble: 'Calle 3 # 4-5',
          disponible_desde: '2026-09-01',
          ipc_faltante: false,
        },
        {
          contrato_id: 'ci2',
          unidad: 'Apto 404',
          inmueble: 'Calle 4 # 5-6',
          disponible_desde: '2026-09-15',
          ipc_faltante: true,
        },
      ],
    },
    terminaciones_por_confirmar: {
      cantidad: 1,
      contratos: [
        {
          contrato_id: 'ct1',
          unidad: 'Apto 505',
          inmueble: 'Calle 5 # 6-7',
          fecha_fin: '2027-03-31',
        },
      ],
    },
  },
};

const PANEL_EN_CERO: PanelArrendador = {
  mes: '2026-10',
  calculado_para: '2026-10-02',
  morosos: [],
  anio: {
    anio: 2026,
    meses: Array.from({ length: 10 }, (_, k) => ({
      mes: `2026-${String(k + 1).padStart(2, '0')}`,
      actual_centavos: 0,
      anterior_centavos: 0,
    })),
    total_actual_centavos: 0,
    total_anterior_centavos: 0,
    variacion_porcentual: null,
  },
  por_inmueble: [],
  ingresos_mes_centavos: 0,
  recaudo: {
    esperado_centavos: 0,
    aprobado_centavos: 0,
    en_revision_centavos: 0,
    sin_reportar_centavos: 0,
    contratos: 0,
  },
  ocupacion: {
    unidades: 0,
    ocupadas: 0,
    libres: 0,
    con_contrato_programado: 0,
    porcentaje: null,
    unidades_detalle: [],
  },
  mora: { contratos: 0, periodos: 0, total_centavos: 0 },
  tendencia: ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((mes) => ({
    mes,
    ingresos_centavos: 0,
  })),
  pendientes: {
    comprobantes_por_validar: 0,
    mantenimientos_pendientes: 0,
    solicitudes_abiertas: { total: 0, urgentes: 0 },
    contratos_por_vencer: { cantidad: 0, contratos: [] },
    incrementos_disponibles: { cantidad: 0, contratos: [] },
    terminaciones_por_confirmar: { cantidad: 0, contratos: [] },
  },
};

/** Responde cada ruta: el Panel con `panel` (o lo que lance) y el conteo de alertas. */
function programar(panel: PanelArrendador | Error, conteoAlertas = 0, iaActiva = false) {
  mockGet.mockImplementation(async (url: string) => {
    if (url === '/alertas/conteo') return { no_leidas: conteoAlertas };
    if (url === '/auth/capacidades') return { ia: { activa: iaActiva } };
    // El teléfono del moroso sale del detalle de su contrato (lo pide «Quién te debe»).
    if (/^\/contratos\/[^/]+$/.test(url)) {
      return { inquilino: { nombre: 'Inquilino', telefono: '3001234567' } };
    }
    if (url === '/arrendadores/panel') {
      if (panel instanceof Error) throw panel;
      return panel;
    }
    throw new Error(`ruta inesperada ${url}`);
  });
}
const llamadasAlPanel = () =>
  mockGet.mock.calls.filter((c) => c[0] === '/arrendadores/panel').length;

async function esperar() {
  await act(async () => {
    await new Promise<void>((r) => setTimeout(r, 20));
  });
}

async function montarPanel(panel: PanelArrendador | Error, conteoAlertas = 0, iaActiva = false) {
  programar(panel, conteoAlertas, iaActiva);
  const montado = await renderizarPantalla(<PanelArrendadorPantalla />, sesion);
  await esperar();
  return montado;
}

beforeEach(() => {
  mockGet.mockReset();
  mockPush.mockReset();
  mockNavegar.mockReset();
  mockEnfoques.length = 0;
});

/** Nodos nativos con ese testID (el componente y su vista nativa comparten props). */
const porTestId = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);
const textosDentro = (n: ReturnType<ReactTestRenderer['root']['findAll']>[number]) =>
  n
    .findAll((h) => typeof h.type === 'string' && typeof h.props.children === 'string')
    .map((h) => h.props.children as string);
const seccion = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.find((n) => n.props.testID === testID && typeof n.type !== 'string');
const tocarFila = async (raiz: ReactTestRenderer, etiqueta: string) =>
  act(async () =>
    raiz.root
      .find(
        (n) =>
          n.props.testID === 'mosaico-hoy' &&
          n.props.accessibilityLabel === etiqueta &&
          !!n.props.onPress,
      )
      .props.onPress(),
  );
const tocarEnlace = async (raiz: ReactTestRenderer, etiqueta: string) =>
  act(async () =>
    raiz.root
      .find((n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function')
      .props.onPress(),
  );

describe('encabezado', () => {
  it('el mes y el día de corte del servidor, sin saludo; enlace «Alertas» con la ventana de sin leer', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO, 2);
    const textos = textosDe(raiz);
    // 2026-10-02 es viernes.
    expect(textos).toContain('Octubre · corte vie 2 oct');
    expect(textos.some((t) => t.startsWith('Hola'))).toBe(false);
    const enlace = raiz.root.find(
      (n) => n.props.testID === 'enlace-alertas' && typeof n.props.onPress === 'function',
    );
    expect(enlace.props.accessibilityLabel).toBe('Alertas, hay sin leer');
    expect(porTestId(raiz, 'alertas-sin-leer')).toHaveLength(1);
  });

  it('sin alertas sin leer no hay ventana; el círculo de tinta trae las iniciales y abre el perfil', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO, 0);
    expect(porTestId(raiz, 'alertas-sin-leer')).toHaveLength(0);
    expect(textosDe(raiz)).toContain('MR');
    await tocarEnlace(raiz, 'Perfil de Marta Ríos');
    expect(mockPush).toHaveBeenLastCalledWith('/perfil');
  });
});

describe('recaudo del mes', () => {
  it('la cifra protagonista (aprobado), «de $ esperado» y la leyenda de tres tramos con sus montos', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    const textos = textosDentro(seccion(raiz, 'recaudo-mes'));
    expect(textos).toEqual(
      expect.arrayContaining([
        'Recaudado en octubre',
        '$ 13.650.000',
        'de $ 17.600.000',
        '■ Aprobado',
        '▨ En revisión',
        '□ Sin reportar',
        '$ 3.350.000',
        '$ 600.000',
      ]),
    );
  });

  it('la barra dice sus tres tramos con las cifras del servidor, sin recalcular', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    expect(porTestId(raiz, 'barra-recaudo')[0].props.accessibilityLabel).toBe(
      'Aprobado $ 13.650.000, en revisión $ 3.350.000, sin reportar $ 600.000',
    );
    expect(porTestId(raiz, 'tramo-aprobado')).toHaveLength(1);
    expect(porTestId(raiz, 'tramo-sin-reportar')).toHaveLength(1);
  });

  it('con mora: «Aparte, $ en mora» y «Cartera →»; abre Ingresos y cartera', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    const textos = textosDe(raiz);
    expect(textos).toEqual(expect.arrayContaining(['Aparte, ', '$ 21.000.000 en mora', 'Cartera →']));
    await tocarEnlace(raiz, 'Ver ingresos y cartera: $ 21.000.000 en mora');
    expect(mockPush).toHaveBeenLastCalledWith('/ingresos');
  });

  it('sin mora: «Nadie te debe.» y «Ingresos →»', async () => {
    const { raiz } = await montarPanel({
      ...PANEL_COMPLETO,
      morosos: [],
      mora: { contratos: 0, periodos: 0, total_centavos: 0 },
    });
    const textos = textosDentro(seccion(raiz, 'recaudo-mes'));
    expect(textos).toEqual(expect.arrayContaining(['Nadie te debe.', 'Ingresos →']));
    await tocarEnlace(raiz, 'Ver ingresos y cartera');
    expect(mockPush).toHaveBeenLastCalledWith('/ingresos');
  });

  it('sin recaudo esperado: lo dice y no dibuja una barra vacía', async () => {
    const { raiz } = await montarPanel(PANEL_EN_CERO);
    expect(textosDe(raiz)).toContain('Aún no hay recaudo esperado este mes.');
    expect(porTestId(raiz, 'barra-recaudo')).toHaveLength(0);
  });
});

describe('Requiere tu acción', () => {
  const filas = (raiz: ReactTestRenderer) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.testID === 'mosaico-hoy')
      .map((n) => n.props.accessibilityLabel as string);

  it('el título cuenta las filas: pendientes con conteo > 0 más una fila por moroso', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    expect(textosDe(raiz)).toContain('Requiere tu acción · 7');
  });

  it('una fila por pendiente con conteo > 0, con número y texto', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    expect(filas(raiz)).toEqual([
      '3 comprobantes por validar',
      '3 solicitudes abiertas · 1 urgente',
      '7 contratos vencen en 30 días',
      '2 incrementos disponibles',
      '1 terminación por confirmar',
    ]);
  });

  it('los pendientes en 0 no aparecen', async () => {
    const { raiz } = await montarPanel({
      ...PANEL_COMPLETO,
      pendientes: {
        ...PANEL_COMPLETO.pendientes,
        comprobantes_por_validar: 0,
        incrementos_disponibles: { cantidad: 0, contratos: [] },
      },
    });
    expect(filas(raiz)).toEqual([
      '3 solicitudes abiertas · 1 urgente',
      '7 contratos vencen en 30 días',
      '1 terminación por confirmar',
    ]);
    expect(textosDe(raiz)).not.toContain('Todo al día por hoy');
  });

  it('cada fila navega a su destino', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    await tocarFila(raiz, '3 comprobantes por validar');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/pagos-arrendador' });
    await tocarFila(raiz, '3 solicitudes abiertas · 1 urgente');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/mantenimiento' });
    await tocarFila(raiz, '7 contratos vencen en 30 días');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/contratos-arrendador' });
    await tocarFila(raiz, '2 incrementos disponibles');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/contratos-arrendador' });
    await tocarFila(raiz, '1 terminación por confirmar');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/terminacion',
      params: { id: 'ct1' },
    });
  });

  it('todo en 0: una sola línea positiva', async () => {
    const { raiz } = await montarPanel(PANEL_EN_CERO);
    expect(filas(raiz)).toEqual([]);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Requiere tu acción', 'Todo al día por hoy']),
    );
  });

  it('mora: una fila por contrato con quién debe, desde cuándo, días y monto; abre el contrato', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    expect(porTestId(raiz, 'fila-moroso')).toHaveLength(2);
    const textos = textosDe(raiz);
    expect(textos).toEqual(
      expect.arrayContaining([
        'Andrés Villa debe desde septiembre',
        'Apto 501 · 29 días · $ 1.500.000',
        'Sin nombre debe desde agosto',
        'Local 53 · 30 días · $ 600.000',
      ]),
    );
    await act(async () => botonDe(raiz, 'Andrés Villa debe desde septiembre').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]', params: { id: 'm1' } });
  });

  it('la mora aparece aunque no haya otros pendientes, y sin mora no hay filas de mora', async () => {
    let { raiz } = await montarPanel({
      ...PANEL_COMPLETO,
      pendientes: PANEL_EN_CERO.pendientes,
    });
    expect(textosDe(raiz)).toContain('Requiere tu acción · 2');
    expect(porTestId(raiz, 'fila-moroso')).toHaveLength(2);
    ({ raiz } = await montarPanel({ ...PANEL_COMPLETO, morosos: [] }));
    expect(porTestId(raiz, 'fila-moroso')).toHaveLength(0);
  });
});

describe('Tus fachadas', () => {
  it('«Tus fachadas · 7 de 8 ocupadas» y un edificio o casa por inmueble, con su resumen accesible', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    expect(textosDe(raiz)).toContain('Tus fachadas · 7 de 8 ocupadas');
    const fachadas = porTestId(raiz, 'fachada-inmueble').map(
      (n) => n.props.accessibilityLabel as string,
    );
    expect(fachadas).toEqual([
      'Los Almendros: 3 al día, 1 en mora, 1 programada, 1 libre',
      'Casa Laureles: 2 al día',
    ]);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['6 unidades', '2 unidades']));
  });

  it('cada fachada abre su inmueble y «Todas →» abre la pestaña Inmuebles', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    await tocarEnlace(raiz, 'Casa Laureles: 2 al día');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/inmueble/[id]', params: { id: 'i2' } });
    await tocarEnlace(raiz, 'Ver todos los inmuebles');
    expect(mockPush).toHaveBeenLastCalledWith('/inmuebles');
  });

  it('sin unidades: lo dice y ofrece agregar un inmueble', async () => {
    const { raiz } = await montarPanel(PANEL_EN_CERO);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Tus fachadas', 'Aún no tienes unidades']));
    expect(porTestId(raiz, 'fachada-inmueble')).toHaveLength(0);
    await act(async () => botonDe(raiz, 'Agregar un inmueble →').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith('/inmueble/nuevo');
  });
});

describe('asistente y secciones que pasaron a Ingresos', () => {
  it('con la IA activa en el servidor, ofrece «Pregúntale a tus arriendos…» y abre el asistente', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO, 0, true);
    expect(textosDe(raiz)).toContain('Pregúntale a tus arriendos…');
    await act(async () =>
      raiz.root
        .find((n) => n.props.testID === 'entrada-asistente' && typeof n.props.onPress === 'function')
        .props.onPress(),
    );
    expect(mockPush).toHaveBeenLastCalledWith('/asistente-arrendador');
  });

  it('sin la IA activa no se ofrece', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO, 0, false);
    expect(porTestId(raiz, 'entrada-asistente')).toHaveLength(0);
  });

  it('el Panel ya no trae «Cómo va el año», la ocupación por unidad ni «Cerrar sesión»', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    const t = textosDe(raiz).join(' | ');
    expect(t).not.toContain('Ingresos 2026');
    expect(t).not.toContain('Ver todos');
    expect(porTestId(raiz, 'cuadro-unidad')).toHaveLength(0);
    expect(hayBoton(raiz, 'Cerrar sesión')).toBe(false);
  });
});

describe('carga, error y refresco', () => {
  it('mientras carga: el encabezado y un esqueleto, sin cifras', async () => {
    mockGet.mockImplementation(() => new Promise(() => undefined));
    const { raiz } = await renderizarPantalla(<PanelArrendadorPantalla />, sesion);
    const textos = textosDe(raiz);
    expect(textos).toContain('Tu panel');
    expect(
      raiz.root.findAll((n) => n.props.accessibilityLabel === 'Cargando').length,
    ).toBeGreaterThan(0);
    expect(textos).not.toContain('Requiere tu acción');
  });

  it('error: mensaje y "Reintentar", que vuelve a pedir el Panel y lo muestra', async () => {
    programar(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<PanelArrendadorPantalla />, sesion);
    await esperar();
    expect(textosDe(raiz)).toContain(MENSAJE_SIN_CONEXION);
    programar(PANEL_COMPLETO);
    await act(async () => {
      botonDe(raiz, 'Reintentar').props.onPress();
    });
    await esperar();
    expect(textosDe(raiz)).toContain('Tus fachadas · 7 de 8 ocupadas');
    expect(llamadasAlPanel()).toBe(2);
  });

  it('pull-to-refresh vuelve a pedir el Panel', async () => {
    const { raiz } = await montarPanel(PANEL_COMPLETO);
    expect(llamadasAlPanel()).toBe(1);
    await act(async () => {
      await raiz.root.findByType(RefreshControl).props.onRefresh();
    });
    expect(llamadasAlPanel()).toBe(2);
  });

  it('al volver a enfocar la pestaña refresca solo si los datos ya están viejos', async () => {
    const { raiz, cliente } = await montarPanel(PANEL_COMPLETO);
    void raiz;
    const enfocar = () =>
      act(async () => {
        mockEnfoques[mockEnfoques.length - 1]();
        await new Promise<void>((r) => setTimeout(r, 20));
      });
    await enfocar();
    expect(llamadasAlPanel()).toBe(1);
    await act(async () => {
      cliente
        .getQueryCache()
        .find({ queryKey: ['arrendador', 'panel'] })
        ?.invalidate();
      // TanStack avisa del cambio con un setTimeout(0): la pantalla ya ve los datos como viejos.
      await new Promise<void>((r) => setTimeout(r, 20));
    });
    await enfocar();
    expect(llamadasAlPanel()).toBe(2);
  });

  it('no hay intervalo: sin enfocar ni arrastrar, no vuelve a pedir', async () => {
    await montarPanel(PANEL_COMPLETO);
    await act(async () => {
      await new Promise<void>((r) => setTimeout(r, 80));
    });
    expect(llamadasAlPanel()).toBe(1);
  });
});

describe('insignia de la pestaña Pagos (misma fuente que el Panel)', () => {
  const etiquetaDePagos = (raiz: ReactTestRenderer) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'tab')
      .map((n) => n.props.accessibilityLabel as string)
      .find((e) => e.startsWith('Pagos'));

  async function montarBarra(panel: PanelArrendador | Error) {
    programar(panel);
    const montado = await renderizarPantalla(<LayoutPestanas />, sesion);
    await esperar();
    return montado.raiz;
  }

  it('con 3 comprobantes por validar: "3"', async () => {
    const raiz = await montarBarra(PANEL_COMPLETO);
    expect(etiquetaDePagos(raiz)).toBe('Pagos, 3 pendientes');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Pagos', '3']));
  });

  it('con 0 no hay insignia', async () => {
    const raiz = await montarBarra(PANEL_EN_CERO);
    expect(etiquetaDePagos(raiz)).toBe('Pagos');
  });

  it('con más de 9, "9+"', async () => {
    const raiz = await montarBarra({
      ...PANEL_COMPLETO,
      pendientes: { ...PANEL_COMPLETO.pendientes, comprobantes_por_validar: 12 },
    });
    expect(etiquetaDePagos(raiz)).toBe('Pagos, 9+ pendientes');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Pagos', '9+']));
  });

  it('con el Panel cargando o con error no hay insignia ni error en la barra', async () => {
    const raiz = await montarBarra(new ErrorSinConexion());
    expect(etiquetaDePagos(raiz)).toBe('Pagos');
  });

  it('las otras pestañas nunca llevan insignia', async () => {
    const raiz = await montarBarra(PANEL_COMPLETO);
    const etiquetas = raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'tab')
      .map((n) => n.props.accessibilityLabel as string);
    expect(etiquetas).toEqual(['Inicio', 'Inmuebles', 'Contratos', 'Pagos, 3 pendientes', 'Cuenta']);
  });
});
