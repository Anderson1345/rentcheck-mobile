// Lista de inmuebles del arrendador v6 (RV6, pantalla 23): filtros cuando hay varios inmuebles
// (todos, con pendientes, libres) y una tarjeta por inmueble con su foto o su dibujo y su estado con palabras;
// cargando, vacío, error con reintento y refresco. El Panel se simula: sin él (cargando o con error) la
// lista se ve igual, sin estados ni pestañas.
import { Image } from 'expo-image';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { act } from 'react-test-renderer';

import Inmuebles from '../../app/(arrendador)/(pestanas)/inmuebles';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { DETALLE_NO_CARGO } from '../componentes/v6/MensajeConexion';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { panelEjemplo, unidadOcupacion } from '../pruebas/datosPanel';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { v6 } from '../tema';

const mockPush = jest.fn();
const mockListar = jest.fn();
const mockPanel = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../api/inmuebles', () => ({
  ...jest.requireActual('../api/inmuebles'),
  listarInmuebles: (...a: unknown[]) => mockListar(...a),
}));
const mockPagos = jest.fn();
jest.mock('../api/pagos', () => ({
  ...jest.requireActual('../api/pagos'),
  listarPagos: (...a: unknown[]) => mockPagos(...a),
}));
const mockContratos = jest.fn();
jest.mock('../api/contratos', () => ({
  ...jest.requireActual('../api/contratos'),
  listarContratos: (...a: unknown[]) => mockContratos(...a),
}));
jest.mock('../api/panel', () => ({
  ...jest.requireActual('../api/panel'),
  obtenerPanelArrendador: (...a: unknown[]) => mockPanel(...a),
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];
const estaCargando = (raiz: Raiz) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityRole === 'progressbar' && n.props.accessibilityLabel === 'Cargando',
  ).length > 0;
/** Nodos nativos con ese testID (el componente y su vista nativa comparten props). */
const porTestId = (raiz: Raiz, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);
const fila = (raiz: Raiz, direccion: string) =>
  raiz.root.find(
    (n) =>
      n.props.testID === 'fila-inmueble' &&
      typeof n.type !== 'string' &&
      n.findAll((h) => h.props.children === direccion).length > 0,
  );
const textosDeFila = (raiz: Raiz, direccion: string) =>
  fila(raiz, direccion)
    .findAll((n) => typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
const pestana = (raiz: Raiz, texto: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'tab' &&
      n.findAll((h) => h.props.children === texto).length > 0,
  );

// Tres inmuebles: A con una unidad en mora, B al día, C sin ocupar.
const INMUEBLES = [
  inmuebleEjemplo({
    id: 'A',
    direccion: 'Calle A 1',
    unidades: [unidadEjemplo({ id: 'a1' }), unidadEjemplo({ id: 'a2' })],
  }),
  inmuebleEjemplo({
    id: 'B',
    direccion: 'Carrera B 2',
    ciudad: 'Medellín',
    estrato: null,
    unidades: [unidadEjemplo({ id: 'b1' })],
  }),
  inmuebleEjemplo({ id: 'C', direccion: 'Diagonal C 3', unidades: [unidadEjemplo({ id: 'c1' })] }),
];
const PANEL = panelEjemplo({
  ocupacion: {
    unidades: 4,
    ocupadas: 3,
    libres: 1,
    con_contrato_programado: 0,
    porcentaje: 75,
    unidades_detalle: [
      unidadOcupacion('a1', 'A', 'EN_MORA'),
      unidadOcupacion('a2', 'A', 'AL_DIA'),
      unidadOcupacion('b1', 'B', 'AL_DIA'),
      unidadOcupacion('c1', 'C', 'LIBRE'),
    ],
  },
  por_inmueble: [
    {
      inmueble_id: 'A',
      direccion: 'Calle A 1',
      ingresos_anio_centavos: 1_365_000_000,
      unidades: 2,
      ocupadas: 2,
      meses: [],
    },
    {
      inmueble_id: 'B',
      direccion: 'Carrera B 2',
      ingresos_anio_centavos: 180_000_000,
      unidades: 1,
      ocupadas: 1,
      meses: [],
    },
    {
      inmueble_id: 'C',
      direccion: 'Diagonal C 3',
      ingresos_anio_centavos: 0,
      unidades: 1,
      ocupadas: 0,
      meses: [],
    },
  ],
});

// Los filtros aparecen desde cuatro inmuebles.
const CUATRO = [
  ...INMUEBLES,
  inmuebleEjemplo({ id: 'D', direccion: 'Avenida D 4', unidades: [unidadEjemplo({ id: 'd1' })] }),
];

beforeEach(() => {
  mockPush.mockReset();
  mockListar.mockReset();
  mockPanel.mockReset();
  mockPanel.mockResolvedValue(PANEL);
  mockPagos.mockReset();
  mockPagos.mockResolvedValue([]);
  mockContratos.mockReset();
  mockContratos.mockResolvedValue([]);
});

describe('Inmuebles (lista)', () => {
  it('cargando: muestra el esqueleto de la lista, no la pantalla vacía', async () => {
    mockListar.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(estaCargando(raiz)).toBe(true);
    expect(textosDe(raiz)).not.toContain('Aún no tienes inmuebles');
  });

  it('vacío: "Aún no tienes inmuebles" y el botón "Agregar inmueble" abre el formulario', async () => {
    mockListar.mockResolvedValue([]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);

    expect(textosDe(raiz)).toContain('Aún no tienes inmuebles');
    expect(estaCargando(raiz)).toBe(false);
    await act(async () => botonDe(raiz, 'Agregar inmueble').props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/inmueble/nuevo');
  });

  it('error: mensaje por código y "Probar otra vez" vuelve a pedir la lista', async () => {
    mockListar.mockRejectedValueOnce(new ErrorSinConexion());
    mockListar.mockResolvedValue([inmuebleEjemplo()]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);

    expect(textosDe(raiz)).toContain(DETALLE_NO_CARGO);
    expect(textosDe(raiz)).not.toContain('Aún no tienes inmuebles');

    await act(async () => botonDe(raiz, 'Probar otra vez').props.onPress());
    await act(async () => {
      await new Promise<void>((r) => setTimeout(r, 10));
    });

    expect(mockListar).toHaveBeenCalledTimes(2);
    expect(textosDe(raiz)).toContain('Calle 45 # 12-30');
  });

  it('error del servidor con código: usa el mensaje en español de ese código', async () => {
    mockListar.mockRejectedValue(
      new ErrorApi({ status: 403, codigo: 'PROHIBIDO', mensaje: 'Forbidden' }),
    );
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDe(raiz)).toContain('No tienes permiso para hacer esto.');
  });

  it('el título, sin repetir en un resumen lo que dice cada tarjeta', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDe(raiz)).toContain('Inmuebles');
    expect(textosDe(raiz).join('|')).not.toContain('3 inmuebles');
  });

  it('sin Panel no inventa los libres', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    mockPanel.mockRejectedValue(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDe(raiz)).toContain('Bogotá, 2 unidades');
    expect(textosDe(raiz).join(' ')).not.toMatch(/libre/i);
  });

  it('tarjetas: dirección, ciudad y unidades (o qué es) y la palabra de su estado', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);

    expect(textosDeFila(raiz, 'Calle A 1')).toEqual(
      expect.arrayContaining(['Bogotá, 2 unidades', '1 atrasado']),
    );
    expect(textosDeFila(raiz, 'Carrera B 2')).toContain('Medellín, apartamento');
    // Al día no hay nada que atender: no lleva etiqueta.
    expect(textosDeFila(raiz, 'Carrera B 2').join(' ')).not.toMatch(/Al día|atrasad|libre/i);
    expect(textosDeFila(raiz, 'Diagonal C 3')).toContain('Libre');
  });

  it('un pago enviado se avisa como «Por revisar»', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    // El Panel dice que hay uno: solo entonces se piden los pagos.
    mockPanel.mockResolvedValue({ ...PANEL, pendientes: { ...PANEL.pendientes, comprobantes_por_validar: 1 } });
    mockPagos.mockResolvedValue([{ id: 'p1', contrato: { id: 'c1', unidad: { id: 'b1' } } }]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    // Primero llega el Panel y después los pagos: son varias vueltas, y con la máquina ocupada una no alcanza.
    for (let i = 0; i < 5; i += 1) await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
    expect(textosDeFila(raiz, 'Carrera B 2')).toContain('Por revisar');
  });

  it('solo lo atrasado va en rojo', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    const colorDe = (direccion: string, texto: string) =>
      StyleSheet.flatten(
        fila(raiz, direccion)
          .findAllByType(Text)
          .find((t) => t.props.children === texto)?.props.style,
      ).color;
    expect(colorDe('Calle A 1', '1 atrasado')).toBe(v6.colores.rojo);
    expect(colorDe('Diagonal C 3', 'Libre')).toBe(v6.colores.verde);
  });

  it('cada tarjeta dice al lector su dirección, qué tiene y su estado', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    const etiquetas = raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.testID === 'fila-inmueble')
      .map((n) => n.props.accessibilityLabel);
    expect(etiquetas).toEqual(
      expect.arrayContaining([
        'Calle A 1, Bogotá, 2 unidades, 1 atrasado',
        'Carrera B 2, Medellín, apartamento',
        'Diagonal C 3, Bogotá, apartamento, Libre',
      ]),
    );
  });

  it('con portada se ve la foto; sin ella, el dibujo de lo que es', async () => {
    mockListar.mockResolvedValue([
      inmuebleEjemplo({ id: 'F', foto_portada_url: 'https://firmada/f' }),
      INMUEBLES[1],
    ]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    const fotos = raiz.root
      .findAllByType(Image)
      .map((i) => i.props.source?.uri)
      .filter(Boolean);
    expect(fotos).toEqual(['https://firmada/f']);
  });

  it('sin Panel (cargando): las tarjetas se ven, sin estados ni filtros', async () => {
    mockListar.mockResolvedValue(CUATRO);
    mockPanel.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    const a = textosDeFila(raiz, 'Calle A 1');
    expect(a).toEqual(expect.arrayContaining(['Calle A 1', 'Bogotá, 2 unidades']));
    expect(textosDe(raiz).join(' ')).not.toMatch(/atrasad|Al día|libre/i);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'tab')).toHaveLength(0);
  });

  it('sin Panel (error): igual, la lista no se bloquea', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    mockPanel.mockRejectedValue(new ErrorApi({ status: 500, codigo: null, mensaje: 'x' }));
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Calle A 1', 'Carrera B 2', 'Diagonal C 3']),
    );
    expect(textosDe(raiz).join(' ')).not.toMatch(/atrasad/i);
  });

  it('pestañas de texto con su conteo; «Con pendientes» filtra los que tienen mora', async () => {
    mockListar.mockResolvedValue(CUATRO);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Todos', 'Con pendientes · 1', 'Libres · 1']),
    );
    expect(pestana(raiz, 'Todos').props.accessibilityState.selected).toBe(true);

    await act(async () => pestana(raiz, 'Con pendientes · 1').props.onPress());
    expect(pestana(raiz, 'Con pendientes · 1').props.accessibilityState.selected).toBe(true);
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Calle A 1');
    expect(textosDe(raiz)).not.toContain('Carrera B 2');
  });

  it('«Libres» deja solo los inmuebles con alguna unidad libre', async () => {
    mockListar.mockResolvedValue(CUATRO);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    await act(async () => pestana(raiz, 'Libres · 1').props.onPress());
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Diagonal C 3');
    await act(async () => pestana(raiz, 'Todos').props.onPress());
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(4);
  });

  it('con pocos inmuebles se ven todos, sin filtros', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'tab')).toHaveLength(0);
    expect(porTestId(raiz, 'fila-inmueble')).toHaveLength(3);
  });

  it('un filtro sin resultados lo dice en vez de dejar la pantalla en blanco', async () => {
    mockListar.mockResolvedValue(CUATRO.map((i) => ({ ...i, unidades: INMUEBLES[1].unidades })));
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    await act(async () => pestana(raiz, 'Con pendientes · 0').props.onPress());
    expect(textosDe(raiz)).toContain('Ningún inmueble tiene atrasos ni pagos por revisar.');
    await act(async () => pestana(raiz, 'Libres · 0').props.onPress());
    expect(textosDe(raiz)).toContain('Todas tus unidades tienen contrato.');
  });

  it('un inmueble sin unidades lo dice', async () => {
    mockListar.mockResolvedValue([inmuebleEjemplo({ id: 'V', direccion: 'Lote V', unidades: [] })]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDeFila(raiz, 'Lote V')).toContain('Bogotá, sin unidades todavía');
  });

  it('tocar una fila abre el detalle del inmueble', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    await act(async () => fila(raiz, 'Calle A 1').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/inmueble/[id]', params: { id: 'A' } });
  });

  it('con una sola unidad se abre la unidad de una vez', async () => {
    mockListar.mockResolvedValue(INMUEBLES);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    await act(async () => fila(raiz, 'Carrera B 2').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]',
      params: { id: 'B', unidadId: 'b1' },
    });
  });

  it('«Agregar» del título abre el formulario', async () => {
    mockListar.mockResolvedValue([inmuebleEjemplo()]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(textosDe(raiz)).toContain('Agregar');
    const mas = raiz.root.find(
      (n) => n.props.accessibilityLabel === 'Agregar inmueble' && !!n.props.onPress,
    );
    await act(async () => mas.props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/inmueble/nuevo');
  });

  it('arrastrar para refrescar vuelve a pedir la lista y el Panel', async () => {
    mockListar.mockResolvedValue([inmuebleEjemplo()]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    expect(mockListar).toHaveBeenCalledTimes(1);
    expect(mockPanel).toHaveBeenCalledTimes(1);

    const control = raiz.root.findByType(ScrollView).props.refreshControl;
    expect(control.type).toBe(RefreshControl);
    await act(async () => {
      await control.props.onRefresh();
    });
    expect(mockListar).toHaveBeenCalledTimes(2);
    expect(mockPanel).toHaveBeenCalledTimes(2);
  });

  it('con la lista vacía también se puede arrastrar para refrescar', async () => {
    mockListar.mockResolvedValue([]);
    const { raiz } = await renderizarPantalla(<Inmuebles />);
    const control = raiz.root.findByType(ScrollView).props.refreshControl;
    await act(async () => {
      await control.props.onRefresh();
    });
    expect(mockListar).toHaveBeenCalledTimes(2);
    expect(hayBoton(raiz, 'Agregar inmueble')).toBe(true);
  });
});
