// Arreglos del arrendador (E8-B, RV6 pantallas 32 a 34): lista por grupos y filtros, terminados, detalle con
// foto o video y cambio de estado con confirmación (doble toque, 409, "sin respuesta"). La puerta en la Cuenta
// se quitó: a los arreglos se llega desde Inicio, el inmueble y la unidad (se prueba en cada pantalla).
import { Alert, Linking, RefreshControl } from 'react-native';
import { act } from 'react-test-renderer';

import MasArrendador from '../../app/(arrendador)/(pestanas)/mas-arrendador';
import ListaMantenimiento from '../../app/(arrendador)/mantenimiento/index';
import ArreglosTerminados from '../../app/(arrendador)/mantenimiento/terminados';
import DetalleMantenimiento from '../../app/(arrendador)/mantenimiento/[id]';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type { SolicitudArrendador } from '../api/mantenimiento';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPatch = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
let mockParams: Record<string, string> = {};
let mockFuente: string | null = null;
let mockEscuchas: ((p: { status: string }) => void)[] = [];

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-video', () => {
  const { View } = jest.requireActual('react-native');
  return {
    useVideoPlayer: (fuente: string) => {
      mockFuente = fuente;
      return {
        addListener: (_evento: string, escucha: (p: { status: string }) => void) => {
          mockEscuchas.push(escucha);
          return { remove: () => undefined };
        },
      };
    },
    VideoView: (props: Record<string, unknown>) => <View testID="video" {...props} />,
  };
});
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
    post: jest.fn(),
    subirArchivo: jest.fn(),
  },
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: async () => undefined,
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Gómez', correo: 'marta@ejemplo.com' },
};

// ---- Datos ----

const URL_UNO = 'https://b.test/s/adjunto.jpg?token=PRIMERO';
const URL_FRESCA = 'https://b.test/s/adjunto.jpg?token=FRESCO';

const solicitud = (id: string, extra: Partial<SolicitudArrendador> = {}): SolicitudArrendador => ({
  id,
  arrendador_id: 'a1',
  unidad_id: 'u1',
  inquilino_id: 'i1',
  descripcion: 'La llave del lavamanos gotea.',
  urgencia: 'MEDIO',
  estado: 'PENDIENTE',
  creado_en: '2026-10-01T15:00:00.000Z',
  actualizado_en: '2026-10-02T15:00:00.000Z',
  adjunto_url: null,
  adjunto_tipo: null,
  unidad: {
    id: 'u1',
    inmueble_id: 'm1',
    nombre: 'Apto 101',
    tipo: 'APARTAMENTO',
    metros_cuadrados: null,
    numero_habitaciones: null,
    numero_banos: null,
    canon_base_centavos: 150_000_000,
    ocupantes_maximos: null,
    acepta_mascotas: false,
    uso_permitido: 'RESIDENCIAL',
    foto_principal_url: null,
    creado_en: '2026-01-01T00:00:00.000Z',
    inmueble: {
      id: 'm1',
      direccion: 'Calle 45 # 12-30',
      ciudad: 'Bogotá',
      estrato: 4,
      matricula_inmobiliaria: 'M-1',
      creado_en: '2026-01-01T00:00:00.000Z',
    },
  },
  inquilino: { id: 'i1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
  ...extra,
});

const INMUEBLES = [
  {
    id: 'm1',
    direccion: 'Calle 45 # 12-30',
    ciudad: 'Bogotá',
    unidades: [
      { id: 'u1', nombre: 'Apto 101' },
      { id: 'u2', nombre: 'Apto 102' },
    ],
  },
  {
    id: 'm2',
    direccion: 'Carrera 7 # 80-10',
    ciudad: 'Bogotá',
    unidades: [{ id: 'u3', nombre: 'Local 5' }],
  },
];

/** Un 409 TRANSICION_INVALIDA como lo responde el servidor. */
const error409 = () =>
  new ErrorApi({ status: 409, codigo: 'TRANSICION_INVALIDA', mensaje: 'Transición no válida' });

const datos: {
  /** Respuesta por URL de la lista (sin clave: la lista a secas). */
  listas: Record<string, unknown>;
  detalle: unknown[];
  inmuebles: unknown;
} = { listas: {}, detalle: [], inmuebles: INMUEBLES };

const LISTA_BASE = '/solicitudes-mantenimiento';
function responder(url: string): Promise<unknown> {
  if (url === '/inmuebles') return Promise.resolve(datos.inmuebles);
  if (url.startsWith(`${LISTA_BASE}/`)) {
    const siguiente = datos.detalle.length > 1 ? datos.detalle.shift() : datos.detalle[0];
    return siguiente instanceof Error ? Promise.reject(siguiente) : Promise.resolve(siguiente);
  }
  if (url === LISTA_BASE || url.startsWith(`${LISTA_BASE}?`)) {
    const valor = url in datos.listas ? datos.listas[url] : [];
    return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
  }
  return Promise.reject(new Error(`Ruta inesperada: ${url}`));
}
const llamadasA = (inicio: string) =>
  mockGet.mock.calls.filter(([u]) => String(u).startsWith(inicio)).length;
const llamadasDetalle = () => llamadasA(`${LISTA_BASE}/`);
const llamadasLista = () =>
  mockGet.mock.calls.filter(([u]) => u === LISTA_BASE || String(u).startsWith(`${LISTA_BASE}?`))
    .length;

// ---- Ayudas ----

const montar = (pantalla: React.ReactElement) => renderizarPantalla(pantalla, sesion);
type Raiz = Awaited<ReturnType<typeof montar>>['raiz'];
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
/** El botón principal vive en la barra fija, no en el contenido que se desplaza (R4-C). */
const enBarraFija = (raiz: Raiz, titulo: string) => {
  const barras = raiz.root.findAll((n) => n.props.testID === 'accion-fija');
  if (barras.length === 0) return false;
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: (typeof barras)[number]) =>
    n.findAll((h) => h.props.children === titulo).length > 0;
  return tiene(barras[0]) && !tiene(desplazable);
};
/** Una opción de la hoja «Filtrar»: urgencia o unidad. */
const opcion = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'radio' &&
      !!n.props.onPress &&
      (n.props.accessibilityLabel === etiqueta ||
        n.findAll((h) => h.props.children === etiqueta).length > 0),
  );
const elegir = async (raiz: Raiz, etiqueta: string) => {
  await act(async () => opcion(raiz, etiqueta).props.onPress());
  await esperar();
};
const abrirFiltros = (raiz: Raiz) => pulsar(raiz, 'Filtrar por urgencia o unidad');
/** Los textos de un grupo de la lista. */
const enGrupo = (raiz: Raiz, testID: string) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && n.props.testID === testID)
    .flatMap((g) => g.findAll((n) => typeof n.type === 'string'))
    .map((n) => n.props.children)
    .filter((t): t is string => typeof t === 'string');
let alerta: jest.SpyInstance;
const confirmarAlerta = async (n = 0) => {
  await act(async () => {
    alerta.mock.calls[n][2][1].onPress();
  });
  await esperar();
};

beforeEach(() => {
  fijarReloj();
  jest.restoreAllMocks();
  for (const m of [mockGet, mockPatch, mockPush, mockBack, mockReplace]) m.mockReset();
  mockDescargar.mockReset().mockResolvedValue({ status: 200, uri: 'file:///cache/c' });
  mockCompartir.mockReset().mockResolvedValue(undefined);
  mockGet.mockImplementation(responder);
  mockPatch.mockResolvedValue({});
  mockParams = { id: 's1' };
  mockFuente = null;
  mockEscuchas = [];
  datos.listas = {};
  datos.detalle = [solicitud('s1')];
  datos.inmuebles = INMUEBLES;
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(restaurarReloj);

// ---------------------------------------------------------------------------------------------

describe('Cuenta del arrendador', () => {
  it('"Mi perfil" abre el perfil y "Cerrar sesión" va al final', async () => {
    const { raiz } = await montar(<MasArrendador />);
    const t = textosDe(raiz);
    expect(t.indexOf('Cerrar sesión')).toBeGreaterThan(t.indexOf('Mi perfil'));
    expect(hayBoton(raiz, 'Cerrar sesión')).toBe(true);
    await act(async () => botonDe(raiz, 'Mi perfil').props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/perfil');
  });
});

// ---------------------------------------------------------------------------------------------

describe('lista de mantenimiento del arrendador', () => {
  const variasSolicitudes = () => [
    solicitud('s1', {
      estado: 'PENDIENTE',
      urgencia: 'ALTO',
      adjunto_tipo: 'IMAGEN',
      adjunto_url: URL_UNO,
    }),
    solicitud('s2', {
      estado: 'EN_PROCESO',
      descripcion: 'Se dañó la cerradura.',
      adjunto_tipo: 'VIDEO',
      adjunto_url: 'https://b.test/v.mp4',
    }),
    solicitud('s3', { estado: 'RESUELTO', descripcion: 'Cambio de bombillo.', urgencia: 'BAJO' }),
    solicitud('s4', { estado: 'PENDIENTE', descripcion: 'Humedad en el techo.' }),
  ];

  it('pide UNA lista sin filtro de estado y la reparte: primero este, sin empezar y en arreglo', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(llamadasLista()).toBe(1);
    expect(mockGet).toHaveBeenCalledWith(LISTA_BASE);
    expect(JSON.stringify(mockGet.mock.calls)).not.toContain('estado=');
    const t = textosDe(raiz);
    expect(enGrupo(raiz, 'primer-arreglo')).toContain('Urgente');
    expect(enGrupo(raiz, 'primer-arreglo')).toContain('La llave del lavamanos gotea.');
    // Cada uno con la figura y la palabra de lo que se dañó.
    expect(enGrupo(raiz, 'sin-empezar')).toEqual(['Sin empezar', 'Humedad', 'Apto 101']);
    expect(enGrupo(raiz, 'en-arreglo')).toEqual(['En camino', 'Cerradura', 'Apto 101']);
    // Lo terminado está aparte.
    expect(t).not.toContain('Cambio de bombillo.');
    await pulsar(raiz, 'Terminados');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/mantenimiento/terminados', params: {} });
    expect(llamadasLista()).toBe(1);
  });

  it('con más de seis en un grupo, filas: quién, dónde y hace cuánto, con la foto en miniatura', async () => {
    datos.listas[LISTA_BASE] = [
      solicitud('s0', { urgencia: 'ALTO', creado_en: '2026-09-01T15:00:00.000Z' }),
      solicitud('s1', { adjunto_tipo: 'IMAGEN', adjunto_url: URL_UNO }),
      solicitud('s2', { adjunto_tipo: 'VIDEO', adjunto_url: 'https://b.test/v.mp4' }),
      ...['s3', 's4', 's5', 's6', 's7'].map((id) => solicitud(id)),
    ];
    const { raiz } = await montar(<ListaMantenimiento />);
    // Creadas el 1 de octubre; hoy es el 2 (reloj fijo).
    expect(enGrupo(raiz, 'sin-empezar')).toContain('Camilo, Apto 101\nayer');
    expect(enGrupo(raiz, 'sin-empezar')).toContain('Camilo, Apto 101\nayer, con video');
    expect(
      raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'fila-arreglo'),
    ).toHaveLength(7);
    expect(
      raiz.root.findAll(
        (n) => typeof n.type === 'string' && n.props.testID === 'miniatura-solicitud',
      ),
    ).toHaveLength(1);
  });

  it('dos que se llamarían igual en el mismo sitio van en filas: se distinguen por lo que contaron', async () => {
    datos.listas[LISTA_BASE] = [
      solicitud('s0', { urgencia: 'ALTO' }),
      solicitud('s1', { descripcion: 'Humedad en el techo.' }),
      solicitud('s2', { descripcion: 'Humedad en el baño.' }),
    ];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(enGrupo(raiz, 'sin-empezar')).toEqual(
      expect.arrayContaining(['Humedad en el techo.', 'Humedad en el baño.']),
    );
  });

  it('R4-C (a8): el lector de pantalla dice todo lo que contaron, de quién es, desde cuándo y si hay video', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(botonDe(raiz, 'Se dañó la cerradura., Camilo, Apto 101, ayer, tiene video')).toBeDefined();
  });

  it('sin nada por empezar, arriba va lo que está en camino', async () => {
    datos.listas[LISTA_BASE] = [variasSolicitudes()[1]];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(enGrupo(raiz, 'primer-arreglo')).toContain('Camilo, Apto 101, en camino');
    expect(enGrupo(raiz, 'en-arreglo')).toEqual([]);
  });

  it('una descripción larga queda en una palabra, pero el lector la dice completa', async () => {
    const larga =
      'Desde el lunes sale agua por debajo del lavaplatos y ya se está dañando la madera del mueble';
    datos.listas[LISTA_BASE] = [
      solicitud('s1', { urgencia: 'ALTO' }),
      solicitud('s2', { descripcion: larga }),
    ];
    const { raiz } = await montar(<ListaMantenimiento />);
    // Se reconoce «lavaplatos»: esa es la palabra. Si no, el comienzo de lo que contaron.
    expect(enGrupo(raiz, 'sin-empezar')).toContain('Lavaplatos');
    expect(
      raiz.root.findAll((n) => String(n.props.accessibilityLabel).startsWith(larga)).length,
    ).toBeGreaterThan(0);
  });

  it('R4-C (a8): lo que está sin empezar va por urgencia y, a igual urgencia, lo más antiguo primero', async () => {
    const creada = (dia: string) => `2026-09-${dia}T15:00:00.000Z`;
    datos.listas[LISTA_BASE] = [
      solicitud('n-baja', {
        descripcion: 'Baja nueva.',
        urgencia: 'BAJO',
        creado_en: creada('20'),
      }),
      solicitud('n-alta', {
        descripcion: 'Alta nueva.',
        urgencia: 'ALTO',
        creado_en: creada('19'),
      }),
      solicitud('v-media', {
        descripcion: 'Media vieja.',
        urgencia: 'MEDIO',
        creado_en: creada('02'),
      }),
      solicitud('v-alta', {
        descripcion: 'Alta vieja.',
        urgencia: 'ALTO',
        creado_en: creada('01'),
      }),
    ];
    const { raiz } = await montar(<ListaMantenimiento />);
    const orden = textosDe(raiz).filter((x) => / (nueva|vieja)\.$/.test(x));
    expect(orden).toEqual(['Alta vieja.', 'Alta nueva.', 'Media vieja.', 'Baja nueva.']);
    expect(textosDe(raiz)).toContain('Urgente, Apto 101');
  });

  it('R4-C (a8): al cambiar un filtro se conserva la lista mientras llega la nueva', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    const { raiz } = await montar(<ListaMantenimiento />);
    mockGet.mockImplementation((url: string) =>
      url === `${LISTA_BASE}?urgencia=BAJO` ? new Promise(() => undefined) : responder(url),
    );
    await abrirFiltros(raiz);
    await elegir(raiz, 'Puede esperar');
    expect(mockGet).toHaveBeenCalledWith(`${LISTA_BASE}?urgencia=BAJO`);
    expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
    expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Cargando')).toHaveLength(0);
  });

  it('un inquilino sin datos del contrato no rompe la fila: queda la unidad', async () => {
    datos.listas[LISTA_BASE] = [
      solicitud('s1', { inquilino: { id: 'i1', nombre: null, cedula: null, telefono: null } }),
    ];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(textosDe(raiz)).toContain('Apto 101');
    expect(todo(raiz)).not.toMatch(/null|undefined/);
  });

  it('tocar una fila abre el detalle, y «Ver el arreglo» abre el primero', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    const { raiz } = await montar(<ListaMantenimiento />);
    await act(async () => botonDe(raiz, 'Humedad en el techo., Camilo, Apto 101, ayer').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/mantenimiento/[id]',
      params: { id: 's4' },
    });
    await pulsar(raiz, 'Ver el arreglo');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mantenimiento/[id]',
      params: { id: 's1' },
    });
  });

  it('filtro de urgencia: pide la lista con ?urgencia= (en el servidor) y la cuenta es la de esa lista', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    datos.listas[`${LISTA_BASE}?urgencia=ALTO`] = [variasSolicitudes()[0]];
    const { raiz } = await montar(<ListaMantenimiento />);
    await abrirFiltros(raiz);
    await elegir(raiz, 'Urgente');
    expect(mockGet).toHaveBeenCalledWith(`${LISTA_BASE}?urgencia=ALTO`);
    expect(enGrupo(raiz, 'sin-empezar')).toEqual([]);
    expect(enGrupo(raiz, 'en-arreglo')).toEqual([]);
    expect(textosDe(raiz)).toContain('Solo ves: los urgentes.');
    await elegir(raiz, 'Todas');
    expect(enGrupo(raiz, 'en-arreglo')).toContain('Cerradura');
  });

  it('filtro de unidad: ofrece solo las unidades de los inmuebles del arrendador y pide ?unidadId=', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    datos.listas[`${LISTA_BASE}?unidadId=u3`] = [solicitud('s9', { descripcion: 'Vidrio roto.' })];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(mockGet).toHaveBeenCalledWith('/inmuebles');
    await abrirFiltros(raiz);
    for (const etiqueta of ['Todas las unidades', 'Apto 101', 'Apto 102', 'Local 5']) {
      expect(opcion(raiz, etiqueta)).toBeTruthy();
    }
    // El inmueble las distingue si se llaman igual.
    expect(textosDe(raiz)).toContain('Carrera 7 # 80-10');
    await elegir(raiz, 'Local 5');
    expect(mockGet).toHaveBeenCalledWith(`${LISTA_BASE}?unidadId=u3`);
    expect(todo(raiz)).toContain('Vidrio roto.');
    expect(textosDe(raiz)).toContain('Solo ves: los arreglos de Local 5.');
  });

  it('desde una unidad llega ya con su filtro', async () => {
    mockParams = { unidadId: 'u3' };
    datos.listas[`${LISTA_BASE}?unidadId=u3`] = [solicitud('s9', { descripcion: 'Vidrio roto.' })];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(mockGet).not.toHaveBeenCalledWith(LISTA_BASE);
    expect(todo(raiz)).toContain('Vidrio roto.');
    await pulsar(raiz, 'Terminados');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/mantenimiento/terminados',
      params: { unidadId: 'u3' },
    });
    await pulsar(raiz, 'Quitar filtros');
    expect(mockGet).toHaveBeenCalledWith(LISTA_BASE);
  });

  it('urgencia y unidad juntas van en la misma petición', async () => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    const { raiz } = await montar(<ListaMantenimiento />);
    await abrirFiltros(raiz);
    await elegir(raiz, 'Puede esperar');
    await elegir(raiz, 'Apto 102');
    expect(mockGet).toHaveBeenCalledWith(`${LISTA_BASE}?urgencia=BAJO&unidadId=u2`);
  });

  it('vacío sin filtros: lo dice y no ofrece quitar filtros', async () => {
    datos.listas[LISTA_BASE] = [];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(todo(raiz)).toContain('Aún no te han pedido arreglos');
    expect(hayBoton(raiz, 'Quitar filtros')).toBe(false);
  });

  it('con todo terminado, lo dice', async () => {
    datos.listas[LISTA_BASE] = [solicitud('s1', { estado: 'RESUELTO' })];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(textosDe(raiz)).toContain('Nada por arreglar');
    expect(textosDe(raiz)).toContain('Ya los terminaste todos');
    expect(hayBoton(raiz, 'Quitar filtros')).toBe(false);
  });

  it('un grupo vacío no deja su título suelto', async () => {
    datos.listas[LISTA_BASE] = [solicitud('s1')];
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(textosDe(raiz)).not.toContain('Sin empezar');
    expect(textosDe(raiz)).not.toContain('Ya los estás arreglando');
  });

  it.each([
    ['sin resultados', [] as SolicitudArrendador[]],
    ['solo con terminados', [solicitud('s3', { estado: 'RESUELTO' })]],
  ])('vacío CON filtros (%s): lo dice y "Quitar filtros" los limpia', async (_caso, respuesta) => {
    datos.listas[LISTA_BASE] = variasSolicitudes();
    datos.listas[`${LISTA_BASE}?urgencia=BAJO`] = respuesta;
    const { raiz } = await montar(<ListaMantenimiento />);
    await abrirFiltros(raiz);
    await elegir(raiz, 'Puede esperar');
    await pulsar(raiz, 'Ver arreglos');
    expect(todo(raiz)).toContain('No hay arreglos con estos filtros');
    expect(todo(raiz)).not.toContain('Aún no te han pedido arreglos');
    await pulsar(raiz, 'Quitar filtros');
    expect(todo(raiz)).not.toContain('Solo ves');
    expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
  });

  it('error: mensaje en español y "Reintentar" vuelve a pedir la lista', async () => {
    datos.listas[LISTA_BASE] = new ErrorApi({ status: 500, codigo: 'ERROR_INTERNO', mensaje: 'x' });
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(todo(raiz)).toContain('Ocurrió un error en el servidor');
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
    const antes = llamadasLista();
    datos.listas[LISTA_BASE] = [solicitud('s1')];
    await pulsar(raiz, 'Reintentar');
    expect(llamadasLista()).toBe(antes + 1);
    expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
  });

  it('arrastrar para refrescar vuelve a pedir la lista', async () => {
    datos.listas[LISTA_BASE] = [solicitud('s1')];
    const { raiz } = await montar(<ListaMantenimiento />);
    const antes = llamadasLista();
    await act(async () => {
      await raiz.root.findByType(RefreshControl).props.onRefresh();
    });
    await esperar();
    expect(llamadasLista()).toBeGreaterThan(antes);
  });

  it('si los inmuebles no cargan, la lista sigue funcionando (solo falta el filtro de unidad)', async () => {
    datos.inmuebles = new Error('sin red');
    mockGet.mockImplementation((url: string) =>
      url === '/inmuebles' ? Promise.reject(new ErrorSinConexion()) : responder(url),
    );
    datos.listas[LISTA_BASE] = variasSolicitudes();
    const { raiz } = await montar(<ListaMantenimiento />);
    expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
    await abrirFiltros(raiz);
    expect(opcion(raiz, 'Urgente')).toBeTruthy();
    expect(todo(raiz)).not.toContain('Todas las unidades');
  });
});

describe('arreglos terminados', () => {
  beforeEach(() => {
    mockParams = {};
  });
  it('solo los terminados, con la fecha en que se reportaron (el servidor no dice cuándo se terminó)', async () => {
    datos.listas[LISTA_BASE] = [
      solicitud('s1'),
      solicitud('s3', { estado: 'RESUELTO', descripcion: 'Cambio de bombillo.', urgencia: 'ALTO' }),
    ];
    const { raiz } = await montar(<ArreglosTerminados />);
    const t = todo(raiz);
    expect(t).toContain('Cambio de bombillo.');
    expect(t).toContain('Lo reportó el 1 de octubre de 2026');
    expect(t).not.toContain('La llave del lavamanos gotea.');
    // Terminado ya no es urgente.
    expect(t).not.toContain('Urgente');
    await pulsar(raiz, 'Cambio de bombillo.');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/mantenimiento/[id]',
      params: { id: 's3' },
    });
  });

  it('de una unidad: pide solo los suyos', async () => {
    mockParams = { unidadId: 'u1' };
    datos.listas[`${LISTA_BASE}?unidadId=u1`] = [solicitud('s3', { estado: 'RESUELTO' })];
    const { raiz } = await montar(<ArreglosTerminados />);
    expect(textosDe(raiz)).toContain('1 de Apto 101');
  });

  it('vacío y error', async () => {
    datos.listas[LISTA_BASE] = [solicitud('s1')];
    const vacio = await montar(<ArreglosTerminados />);
    expect(todo(vacio.raiz)).toContain('Todavía no hay arreglos terminados');
    datos.listas[LISTA_BASE] = new ErrorSinConexion();
    const { raiz } = await montar(<ArreglosTerminados />);
    expect(todo(raiz)).toContain('No pudimos traer');
    datos.listas[LISTA_BASE] = [solicitud('s3', { estado: 'RESUELTO' })];
    await pulsar(raiz, 'Probar otra vez');
    expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
  });
});

// ---------------------------------------------------------------------------------------------

describe('detalle de la solicitud (arrendador)', () => {
  it('muestra descripción, urgencia, estado con su frase, fechas, unidad e inquilino con su teléfono (solo texto)', async () => {
    datos.detalle = [solicitud('s1', { urgencia: 'ALTO' })];
    const { raiz } = await montar(<DetalleMantenimiento />);
    const t = todo(raiz);
    expect(t).toContain('La llave del lavamanos gotea.');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Urgente', ', ayer']));
    expect(t).toContain('Apto 101, Camilo Pardo\nCalle 45 # 12-30');
    expect(t).toContain('Camilo lo reportó el 1 de octubre de 2026.');
    expect(t).not.toContain('Adjunto');
    expect(hayBoton(raiz, 'Ver grande')).toBe(false);
  });

  it('R4-C (a8): "Llamar" abre tel: con el teléfono del inquilino', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { raiz } = await montar(<DetalleMantenimiento />);
    await pulsar(raiz, 'Llamar');
    expect(abrir).toHaveBeenCalledWith('tel:3001234567');
  });

  it('R4-C: el protagonista va arriba y el cambio de estado en la barra fija', async () => {
    datos.detalle = [solicitud('s1', { estado: 'PENDIENTE' })];
    const { raiz } = await montar(<DetalleMantenimiento />);
    // Lo que contaron es el título; si cabe entero, no se repite debajo.
    expect(textosDe(raiz).filter((x) => x === 'La llave del lavamanos gotea.')).toHaveLength(1);
    expect(enBarraFija(raiz, 'Lo estoy arreglando')).toBe(true);
    expect(enBarraFija(raiz, 'Ya quedó arreglado')).toBe(true);
  });

  it('R4-C: resuelta, sin barra de acciones', async () => {
    datos.detalle = [solicitud('s1', { estado: 'RESUELTO' })];
    const { raiz } = await montar(<DetalleMantenimiento />);
    expect(raiz.root.findAll((n) => n.props.testID === 'accion-fija')).toHaveLength(0);
  });

  it('un inquilino sin datos del contrato se dice sin inventar un teléfono', async () => {
    datos.detalle = [
      solicitud('s1', { inquilino: { id: 'i1', nombre: null, cedula: null, telefono: null } }),
    ];
    const { raiz } = await montar(<DetalleMantenimiento />);
    expect(todo(raiz)).toContain('Lo reportaron el 1 de octubre de 2026.');
    expect(todo(raiz)).not.toContain('Teléfono');
    expect(hayBoton(raiz, 'Llamar')).toBe(false);
  });

  it('PENDIENTE ofrece dos botones; EN_PROCESO uno; RESUELTO ninguno, con su texto', async () => {
    datos.detalle = [solicitud('s1', { estado: 'PENDIENTE' })];
    const a = await montar(<DetalleMantenimiento />);
    expect(hayBoton(a.raiz, 'Lo estoy arreglando')).toBe(true);
    expect(hayBoton(a.raiz, 'Ya quedó arreglado')).toBe(true);

    datos.detalle = [solicitud('s1', { estado: 'EN_PROCESO' })];
    const b = await montar(<DetalleMantenimiento />);
    expect(hayBoton(b.raiz, 'Lo estoy arreglando')).toBe(false);
    expect(hayBoton(b.raiz, 'Ya quedó arreglado')).toBe(true);
    expect(todo(b.raiz)).toContain('Ya lo estás arreglando, ayer');

    datos.detalle = [solicitud('s1', { estado: 'RESUELTO' })];
    const c = await montar(<DetalleMantenimiento />);
    expect(hayBoton(c.raiz, 'Lo estoy arreglando')).toBe(false);
    expect(hayBoton(c.raiz, 'Ya quedó arreglado')).toBe(false);
    expect(todo(c.raiz)).toContain('Este arreglo ya está terminado');
  });

  describe('cambio de estado', () => {
    it('"Lo estoy arreglando" pide confirmación y no envía hasta confirmar', async () => {
      datos.detalle = [solicitud('s1'), solicitud('s1', { estado: 'EN_PROCESO' })];
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Lo estoy arreglando');
      expect(alerta).toHaveBeenCalledTimes(1);
      expect(alerta.mock.calls[0][0]).toBe('¿Ya lo estás arreglando?');
      expect(alerta.mock.calls[0][1]).toContain('Ya los estás arreglando');
      expect(mockPatch).not.toHaveBeenCalled();
      await confirmarAlerta();
      expect(mockPatch).toHaveBeenCalledWith('/solicitudes-mantenimiento/s1/estado', {
        estado: 'EN_PROCESO',
      });
      expect(todo(raiz)).toContain('Listo: quedó como «Ya lo estás arreglando».');
      expect(hayBoton(raiz, 'Lo estoy arreglando')).toBe(false);
      expect(hayBoton(raiz, 'Ya quedó arreglado')).toBe(true);
    });

    it('"Ya quedó arreglado" avisa que queda terminado, sin prometer notificaciones, y deja el detalle en solo lectura', async () => {
      datos.detalle = [
        solicitud('s1', { estado: 'EN_PROCESO' }),
        solicitud('s1', { estado: 'RESUELTO' }),
      ];
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Ya quedó arreglado');
      const mensaje = alerta.mock.calls[0][1] as string;
      expect(mensaje).toContain('terminado');
      expect(mensaje).toContain('No se puede volver atrás');
      expect(mensaje.toLowerCase()).not.toMatch(/notific|alert/);
      await confirmarAlerta();
      expect(mockPatch).toHaveBeenCalledWith('/solicitudes-mantenimiento/s1/estado', {
        estado: 'RESUELTO',
      });
      expect(todo(raiz)).toContain('Listo: el arreglo quedó terminado.');
      expect(todo(raiz)).toContain('Este arreglo ya está terminado');
      expect(hayBoton(raiz, 'Ya quedó arreglado')).toBe(false);
    });

    it('cancelar la confirmación no envía nada', async () => {
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Ya quedó arreglado');
      expect(mockPatch).not.toHaveBeenCalled();
    });

    it('un éxito vuelve a pedir el detalle y las listas del arrendador', async () => {
      datos.detalle = [solicitud('s1'), solicitud('s1', { estado: 'EN_PROCESO' })];
      const { raiz, cliente } = await montar(<DetalleMantenimiento />);
      const invalidar = jest.spyOn(cliente, 'invalidateQueries');
      await pulsar(raiz, 'Lo estoy arreglando');
      await confirmarAlerta();
      expect(invalidar).toHaveBeenCalledWith({ queryKey: ['arrendador', 'solicitudes'] });
    });

    it('doble toque: una sola llamada', async () => {
      mockPatch.mockReturnValue(new Promise(() => undefined));
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Lo estoy arreglando');
      await act(async () => {
        alerta.mock.calls[0][2][1].onPress();
        alerta.mock.calls[0][2][1].onPress();
      });
      expect(mockPatch).toHaveBeenCalledTimes(1);
    });

    it('409 TRANSICION_INVALIDA: refresca la solicitud y muestra el estado REAL (no queda desactualizada)', async () => {
      mockPatch.mockRejectedValue(error409());
      datos.detalle = [solicitud('s1'), solicitud('s1', { estado: 'RESUELTO' })];
      const { raiz } = await montar(<DetalleMantenimiento />);
      const antes = llamadasDetalle();
      await pulsar(raiz, 'Lo estoy arreglando');
      await confirmarAlerta();
      expect(llamadasDetalle()).toBeGreaterThan(antes);
      expect(todo(raiz)).toContain(
        'La solicitud ya cambió de estado. Te mostramos el estado actual.',
      );
      expect(hayBoton(raiz, 'Lo estoy arreglando')).toBe(false);
      expect(hayBoton(raiz, 'Ya quedó arreglado')).toBe(false);
    });

    it('404 al cambiar el estado: habla de la solicitud, no del contrato', async () => {
      mockPatch.mockRejectedValue(
        new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' }),
      );
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Ya quedó arreglado');
      await confirmarAlerta();
      expect(todo(raiz)).toContain('No encontramos esa solicitud');
      expect(todo(raiz)).not.toContain('Contrato no encontrado');
    });

    it('sin respuesta y SÍ se aplicó: lo comprueba leyendo la solicitud y da el éxito, sin reenviar', async () => {
      mockPatch.mockRejectedValue(new ErrorSinConexion());
      datos.detalle = [solicitud('s1'), solicitud('s1', { estado: 'EN_PROCESO' })];
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Lo estoy arreglando');
      await confirmarAlerta();
      expect(mockPatch).toHaveBeenCalledTimes(1);
      expect(todo(raiz)).toContain('Listo: quedó como «Ya lo estás arreglando».');
      expect(todo(raiz)).not.toContain('No hay conexión');
    });

    it('sin respuesta y NO se aplicó: lo dice, deja reintentar y no reenvía solo', async () => {
      mockPatch.mockRejectedValue(new ErrorSinConexion());
      datos.detalle = [solicitud('s1')];
      const { raiz } = await montar(<DetalleMantenimiento />);
      await pulsar(raiz, 'Lo estoy arreglando');
      await confirmarAlerta();
      expect(mockPatch).toHaveBeenCalledTimes(1);
      expect(todo(raiz)).toContain('No se aplicó. Puedes intentarlo de nuevo.');
      expect(todo(raiz)).not.toContain('Listo:');
      expect(hayBoton(raiz, 'Lo estoy arreglando')).toBe(true);
    });

    it('sin respuesta y sin poder comprobar: no afirma nada y ofrece "Verificar" (que no reenvía)', async () => {
      mockPatch.mockRejectedValue(new ErrorSinConexion());
      const { raiz } = await montar(<DetalleMantenimiento />);
      datos.detalle = [new ErrorSinConexion()];
      await pulsar(raiz, 'Lo estoy arreglando');
      await confirmarAlerta();
      expect(todo(raiz)).toContain('No sabemos si se aplicó');
      expect(todo(raiz)).not.toContain('Listo:');
      expect(hayBoton(raiz, 'Verificar')).toBe(true);

      datos.detalle = [solicitud('s1', { estado: 'EN_PROCESO' })];
      await pulsar(raiz, 'Verificar');
      expect(mockPatch).toHaveBeenCalledTimes(1);
      expect(todo(raiz)).toContain('Listo: quedó como «Ya lo estás arreglando».');
    });
  });

  describe('adjunto', () => {
    const conAdjunto = (tipo: 'IMAGEN' | 'VIDEO' | null, url: string | null) =>
      solicitud('s1', { adjunto_tipo: tipo, adjunto_url: url });

    it('imagen: vista previa y "Ver grande" vuelve a pedir la solicitud (URL fresca) antes de abrir', async () => {
      datos.detalle = [conAdjunto('IMAGEN', URL_UNO), conAdjunto('IMAGEN', URL_FRESCA)];
      const { raiz } = await montar(<DetalleMantenimiento />);
      const antes = llamadasDetalle();
      await pulsar(raiz, 'Ver grande');
      expect(llamadasDetalle()).toBe(antes + 1);
      expect(hayBoton(raiz, 'Cerrar')).toBe(true);
      const fuentes = raiz.root
        .findAll((n) => n.props.accessibilityLabel === 'Foto del arreglo' && n.props.source)
        .map((n) => (n.props.source as { uri: string }).uri);
      expect(fuentes).toContain(URL_FRESCA);
    });

    it('video: no se carga hasta pedirlo y "Reproducir video" usa la URL fresca', async () => {
      datos.detalle = [
        conAdjunto('VIDEO', 'https://b.test/v.mp4?token=PRIMERO'),
        conAdjunto('VIDEO', 'https://b.test/v.mp4?token=FRESCO'),
      ];
      const { raiz } = await montar(<DetalleMantenimiento />);
      expect(mockFuente).toBeNull();
      await pulsar(raiz, 'Reproducir video');
      expect(mockFuente).toBe('https://b.test/v.mp4?token=FRESCO');
      expect(raiz.root.findAll((n) => n.props.testID === 'video').length).toBeGreaterThan(0);
    });

    it('sin adjunto no hay bloque; con tipo pero sin URL, "Adjunto no disponible"', async () => {
      datos.detalle = [conAdjunto('VIDEO', null)];
      const { raiz } = await montar(<DetalleMantenimiento />);
      expect(todo(raiz)).toContain('Adjunto no disponible');
      expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
    });
  });

  it('404: "No encontrado" con botón Volver', async () => {
    datos.detalle = [new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' })];
    const { raiz } = await montar(<DetalleMantenimiento />);
    expect(todo(raiz)).toContain('No encontrado');
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  it('error al cargar: mensaje y "Probar otra vez"', async () => {
    datos.detalle = [new ErrorSinConexion()];
    const { raiz } = await montar(<DetalleMantenimiento />);
    expect(todo(raiz)).toContain('No pudimos traer');
    datos.detalle = [solicitud('s1')];
    await pulsar(raiz, 'Probar otra vez');
    expect(todo(raiz)).toContain('La llave del lavamanos gotea.');
  });
});
