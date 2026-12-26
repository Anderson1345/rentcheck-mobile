// Portal del inquilino, lectura (E6-A): contrato seleccionado, selector, agregar con código, Mi panel
// (ACTIVO / PROGRAMADO / finalizado; rediseño R3-B, el detalle de sus bloques está en
// miPanelInquilino.test), Mi contrato, estado de cuenta, Mis contratos y Más (rediseño R4-B),
// aislamiento (404) y sin conexión.
import type { ReactNode } from 'react';
import { Linking, Text } from 'react-native';
import { act } from 'react-test-renderer';

import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import MasInquilino from '../../app/(inquilino)/(pestanas)/mas';
import PagosInquilino from '../../app/(inquilino)/(pestanas)/pagos';
import SolicitudesInquilino from '../../app/(inquilino)/(pestanas)/solicitudes';
import AgregarContrato from '../../app/(inquilino)/agregar-contrato';
import MiContrato from '../../app/(inquilino)/mi-contrato/[id]/index';
import ComoPagar from '../../app/(inquilino)/como-pagar';
import EstadoCuentaInquilino from '../../app/(inquilino)/mi-contrato/[id]/estado-cuenta';
import UnMes from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import FotosDeEntrega from '../../app/(inquilino)/mi-contrato/[id]/fotos';
import Irme from '../../app/(inquilino)/mi-contrato/[id]/irme';
import LeerContrato from '../../app/(inquilino)/mi-contrato/[id]/leer';
import MisContratos from '../../app/(inquilino)/mis-contratos';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type { DocumentoContrato, EstadoCuenta } from '../api/contratos';
import type {
  ContratoInquilinoDetalle,
  ContratoInquilinoResumen,
  PanelContratoInquilino,
} from '../api/inquilino';
import {
  ContratoSeleccionadoProvider,
  useContratoSeleccionado,
} from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, campoDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { ReactTestInstance } from 'react-test-renderer';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { guardarCodigoPendiente, limpiarCodigoPendiente } from '../sesion/codigoPendiente';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDismissAll = jest.fn();
const mockCopiar = jest.fn();
const mockPegar = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();
let mockParams: Record<string, string> = {};

const mockRedirigir = jest.fn();
jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: unknown }) => {
    mockRedirigir(href);
    return null;
  },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    dismissAll: mockDismissAll,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-clipboard', () => ({
  setStringAsync: (...a: unknown[]) => mockCopiar(...a),
  getStringAsync: () => mockPegar(),
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: (...a: unknown[]) => mockBorrar(...a),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

// ---- Datos de prueba ----

const resumen = (
  id: string,
  extra: Partial<ContratoInquilinoResumen> = {},
): ContratoInquilinoResumen => ({
  id,
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  unidad: { id: `u-${id}`, nombre: id === 'c1' ? 'Apto 302' : 'Apto 401', tipo: 'APARTAMENTO' },
  inmueble: { direccion: id === 'c1' ? 'Calle 45 # 12-30' : 'Carrera 7 # 80-10', ciudad: 'Bogotá' },
  estado_pago: 'al_dia',
  ...extra,
});

const PANEL_ACTIVO: PanelContratoInquilino = {
  contrato_id: 'c1',
  estado: 'ACTIVO',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  dias_restantes: 45,
  canon_vigente_centavos: 150_000_000,
  estado_pago: 'al_dia',
  proximo_periodo: {
    periodo: '2026-11-01T00:00:00.000Z',
    fecha_limite: '2026-11-05T00:00:00.000Z',
    monto_centavos: 150_000_000,
    estado: 'PENDIENTE',
    referencia: 'REF-AAAAA-BBBBB',
  },
  periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
};
const PANEL_PROGRAMADO: PanelContratoInquilino = {
  contratoFinalizado: false,
  programado: true,
  estado: 'PROGRAMADO',
  fecha_inicio: '2027-02-01T00:00:00.000Z',
  fecha_fin: '2028-01-31T00:00:00.000Z',
};

const DOC: DocumentoContrato = {
  id: 'd1',
  tipo: 'CONTRATO_ORIGINAL',
  version: 1,
  generado_en: '2026-01-01T15:00:00.000Z',
  hash_sha256: 'abc',
  url_firmada: 'https://b.test/s/doc1.pdf?token=SECRETO1',
};

const DETALLE: ContratoInquilinoDetalle = {
  contratoId: 'c1',
  unidad: { id: 'u-c1', nombre: 'Apto 302', tipo: 'APARTAMENTO', foto_principal_url: null },
  estado: 'ACTIVO',
  programado: false,
  canon_centavos: 150_000_000,
  dia_pago: 5,
  forma_pago: 'Transferencia',
  deposito_centavos: 300_000_000,
  datos_recaudo: 'Bancolombia ahorros 123-456',
  arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: null },
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  pdf_contrato_url: 'https://obsoleto.test/viejo.pdf?token=VIEJO',
  documentos: [DOC],
  incrementos_ipc: [
    {
      id: 'i1',
      fecha_aplicacion: '2026-06-01T00:00:00.000Z',
      canon_anterior_centavos: 142_857_143,
      canon_nuevo_centavos: 150_000_000,
      porcentaje_ipc_aplicado: '5.00',
    },
  ],
  terminacion_anticipada: {
    estado: 'NINGUNA',
    solicitada_por: null,
    solicitada_en: null,
    motivo: null,
    fecha_efectiva: null,
    confirmada_por: null,
    confirmada_en: null,
    puede_confirmar: false,
    puede_cancelar: false,
  },
  aviso_no_renovacion: {
    estado: 'NINGUNO',
    dado_por: null,
    dado_en: null,
    motivo: null,
    puede_dar: true,
    puede_cancelar: false,
  },
  fotos_entrega: [
    {
      id: 'f1',
      contrato_id: 'c1',
      unidad_id: 'u1',
      momento: 'ENTREGA',
      zona: 'Sala',
      creado_en: '2026-01-01T15:00:00.000Z',
      foto_url: 'https://b.test/f1.jpg?token=FOTO1',
    },
    {
      id: 'f2',
      contrato_id: 'c1',
      unidad_id: 'u1',
      momento: 'ENTREGA',
      zona: 'Cocina',
      creado_en: '2026-01-01T15:00:00.000Z',
      foto_url: null,
    },
  ],
  fotos_devolucion: [
    {
      id: 'f9',
      contrato_id: 'c1',
      unidad_id: 'u1',
      momento: 'DEVOLUCION',
      zona: 'Baño devuelto',
      creado_en: '2026-12-31T15:00:00.000Z',
      foto_url: 'https://b.test/f9.jpg?token=FOTO9',
    },
  ],
};

const CUENTA: EstadoCuenta = {
  estadoPago: 'en_mora',
  periodos: [
    {
      periodo: '2026-10-01T00:00:00.000Z',
      fechaLimite: '2026-10-05T00:00:00.000Z',
      canonVigenteCentavos: 150_000_000,
      estado: 'VENCIDO',
      montoAprobadoCentavos: 0,
    },
  ],
};

type Parte = 'detalle' | 'panel' | 'estado-cuenta' | 'documentos';
/** Lo que responde cada ruta; un Error se lanza (para simular 404 o falta de red). */
const respuestas: {
  lista: unknown;
  porContrato: Record<string, Partial<Record<Parte, unknown>>>;
} = { lista: [], porContrato: {} };

const error404 = () => new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' });

function responderGet(url: string): Promise<unknown> {
  if (url === '/inquilino/mi-arriendo') return Promise.resolve([]);
  if (url === '/inquilino/contratos') {
    return respuestas.lista instanceof Error
      ? Promise.reject(respuestas.lista)
      : Promise.resolve(respuestas.lista);
  }
  const m = /^\/inquilino\/contratos\/([^/]+)(?:\/(panel|estado-cuenta|documentos))?$/.exec(url);
  if (!m) return Promise.reject(new Error(`Ruta inesperada: ${url}`));
  const valor = respuestas.porContrato[m[1]]?.[(m[2] as Parte | undefined) ?? 'detalle'];
  if (valor === undefined) return Promise.reject(error404());
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}

const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([url]) => url === ruta).length;

function montarContrato(id: string, partes: Partial<Record<Parte, unknown>>) {
  respuestas.porContrato[id] = partes;
}

// ---- Ayudas de render ----

function Envoltura({ children }: { children: ReactNode }) {
  return <ContratoSeleccionadoProvider>{children}</ContratoSeleccionadoProvider>;
}
const montar = (pantalla: ReactNode) =>
  renderizarPantalla(<Envoltura>{pantalla}</Envoltura>, sesion);

type Raiz = Awaited<ReturnType<typeof montar>>['raiz'];

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
/** Son dos consultas seguidas (contratos y panel): se espera a que lleguen, no un tiempo fijo. */
const esperarHasta = async (condicion: () => boolean) => {
  for (let i = 0; i < 100 && !condicion(); i++) await esperar();
};
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
/** El botón principal vive en la barra fija, no en el contenido que se desplaza (R4-B). */
const enBarraFija = (raiz: Raiz, titulo: string) => {
  const barra = raiz.root.findByProps({ testID: 'accion-fija' });
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: ReactTestInstance) => n.findAll((h) => h.props.children === titulo).length > 0;
  return tiene(barra) && !tiene(desplazable);
};
/** Orden de las secciones con testID (solo nodos nativos). */
const ordenDe = (raiz: Raiz, ids: string[]) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && ids.includes(n.props.testID))
    .map((n) => n.props.testID as string);
const cabecera = (raiz: Raiz) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      typeof n.props.accessibilityLabel === 'string' &&
      n.props.accessibilityLabel.startsWith('Cambiar de contrato') &&
      typeof n.props.onPress === 'function',
  );

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [
    mockGet,
    mockPost,
    mockPush,
    mockBack,
    mockReplace,
    mockDismissAll,
    mockCopiar,
    mockPegar,
    mockDescargar,
    mockCompartir,
    mockBorrar,
    mockRedirigir,
  ])
    m.mockReset();
  mockGet.mockImplementation(responderGet);
  mockCopiar.mockResolvedValue(true);
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/c.pdf' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  mockParams = {};
  respuestas.lista = [resumen('c1'), resumen('c2', { estado: 'PROGRAMADO', estado_pago: null })];
  respuestas.porContrato = {
    c1: { panel: PANEL_ACTIVO, detalle: DETALLE, documentos: [DOC], 'estado-cuenta': CUENTA },
    c2: { panel: PANEL_PROGRAMADO, detalle: { ...DETALLE, contratoId: 'c2' } },
  };
  limpiarCodigoPendiente();
});

// ---------------------------------------------------------------------------------------------

describe('pestañas Pagos y Solicitudes', () => {
  it('Pagos (E7-A) y Solicitudes (E8-A) ya son reales: ninguna es un "Próximamente"', async () => {
    const pagos = await montar(<PagosInquilino />);
    expect(todo(pagos.raiz)).not.toContain('Próximamente');
    expect(todo(pagos.raiz)).toContain('Mis pagos');
    const solicitudes = await montar(<SolicitudesInquilino />);
    expect(todo(solicitudes.raiz)).not.toContain('Próximamente');
    expect(todo(solicitudes.raiz)).toContain('Arreglos');
  });
});

describe('Mi panel: contrato seleccionado y selector', () => {
  it('sin contratos: estado vacío con "Agregar contrato con código"', async () => {
    respuestas.lista = [];
    const { raiz } = await montar(<MiPanel />);
    expect(todo(raiz)).toContain('Aún no tienes contratos');
    await pulsar(raiz, 'Agregar contrato con código');
    expect(mockPush).toHaveBeenCalledWith('/agregar-contrato');
    expect(mockGet).not.toHaveBeenCalledWith(expect.stringContaining('/panel'));
  });

  it('por defecto elige el primero de la lista: dice cuál se está viendo y pide su panel', async () => {
    const { raiz } = await montar(<MiPanel />);
    expect(todo(raiz)).toContain('Apto 302 | Calle 45 # 12-30');
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/panel');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c2/panel');
  });

  it('«Cambiar» abre "Mis contratos"', async () => {
    const { raiz } = await montar(<MiPanel />);
    await act(async () => cabecera(raiz).props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/mis-contratos');
  });

  it('no usa los alias obsoletos /inquilino/mi-*', async () => {
    await montar(<MiPanel />);
    // «Mi arriendo» (EA2) es una ruta propia, no uno de esos alias.
    const urls = mockGet.mock.calls.map(([url]) => String(url)).filter((u) => u !== '/inquilino/mi-arriendo');
    for (const url of urls) expect(url).not.toContain('/mi-');
  });

  it('error al cargar la lista: aviso y "Probar otra vez"', async () => {
    respuestas.lista = new ErrorSinConexion();
    const { raiz } = await montar(<MiPanel />);
    expect(todo(raiz)).toMatch(/No pudimos traer/);
    respuestas.lista = [resumen('c1')];
    await pulsar(raiz, 'Probar otra vez');
    await esperarHasta(() => todo(raiz).includes('Debes octubre'));
    expect(todo(raiz)).toContain('Debes octubre');
    // Con un solo contrato no hay entre cuáles cambiar.
    expect(todo(raiz)).not.toContain('Cambiar');
  });
});

describe('Mis contratos', () => {
  it('cada contrato con su unidad, dirección, hasta o desde cuándo; "Agregar otro con código" en la barra fija', async () => {
    const { raiz } = await montar(<MisContratos />);
    const t = todo(raiz);
    expect(t).toContain('Apto 302');
    expect(t).toContain('Calle 45 # 12-30, Bogotá');
    expect(t).toContain('Hasta diciembre de 2026');
    expect(t).toContain('Apto 401');
    expect(t).toContain('Carrera 7 # 80-10, Bogotá');
    expect(t).toMatch(/Desde enero de 2026/);
    expect(t).not.toContain('Tiene saldo vencido');
    expect(enBarraFija(raiz, 'Agregar otro con código')).toBe(true);
    await pulsar(raiz, 'Agregar otro con código');
    expect(mockPush).toHaveBeenCalledWith('/agregar-contrato');
  });

  it('el que debe lo dice, y solo ese', async () => {
    respuestas.lista = [resumen('c1', { estado_pago: 'en_mora' }), resumen('c2')];
    const { raiz } = await montar(<MisContratos />);
    expect(textosDe(raiz).filter((x) => x.includes('Tiene saldo vencido'))).toHaveLength(1);
  });

  it('el contrato seleccionado va marcado (y lo anuncia el lector)', async () => {
    const { raiz } = await montar(<MisContratos />);
    const filas = raiz.root.findAll(
      (n) => typeof n.type !== 'string' &&
        n.props.testID === 'fila-mi-contrato' &&
        n.props.accessibilityState !== undefined &&
        typeof n.props.onPress === 'function',
    );
    expect(filas.map((f) => f.props.accessibilityState?.selected)).toEqual([true, false]);
    expect(textosDe(raiz).filter((x) => x.includes('Lo estás viendo'))).toHaveLength(1);
  });

  it('los contratos cerrados van en una sección aparte', async () => {
    respuestas.lista = [resumen('c1'), resumen('c2', { estado: 'VENCIDO', estado_pago: null })];
    const { raiz } = await montar(<MisContratos />);
    expect(ordenDe(raiz, ['contratos-vigentes', 'contratos-cerrados'])).toEqual([
      'contratos-vigentes',
      'contratos-cerrados',
    ]);
    const [cerrados] = raiz.root.findAll(
      (n) => typeof n.type === 'string' && n.props.testID === 'contratos-cerrados',
    );
    expect(
      cerrados.findAll((n) => n.props.children === 'Apto 401').length,
    ).toBeGreaterThan(0);
    expect(todo(raiz)).toContain('Cerrados');
  });

  it('un contrato PROGRAMADO va en «Por empezar», entre los vigentes y los cerrados', async () => {
    respuestas.lista = [resumen('c2', { estado: 'PROGRAMADO', estado_pago: null }), resumen('c1')];
    const { raiz } = await montar(<MisContratos />);
    expect(ordenDe(raiz, ['contratos-vigentes', 'contratos-programados'])).toEqual([
      'contratos-vigentes',
      'contratos-programados',
    ]);
    expect(todo(raiz)).toContain('Por empezar');
  });

  it('error al cargar: "Reintentar" vuelve a pedir la lista', async () => {
    respuestas.lista = new ErrorApi({ status: 500, codigo: null, mensaje: 'caído' });
    const { raiz } = await montar(<MisContratos />);
    respuestas.lista = [resumen('c1')];
    await pulsar(raiz, 'Reintentar');
    expect(todo(raiz)).toContain('Calle 45 # 12-30, Bogotá');
  });

  it('sin contratos: estado vacío con el botón de agregar', async () => {
    respuestas.lista = [];
    const { raiz } = await montar(<MisContratos />);
    expect(todo(raiz)).toContain('Aún no tienes contratos');
    expect(hayBoton(raiz, 'Agregar otro con código')).toBe(true);
  });

  it('con 2 contratos, elegir el segundo cambia el panel sin mezclar datos y vuelve atrás', async () => {
    const { raiz } = await montar(
      <>
        <MiPanel />
        <MisContratos />
      </>,
    );
    expect(todo(raiz)).toContain('Debes octubre');
    expect(todo(raiz)).toContain('$1.500.000');

    await pulsar(raiz, 'Apto 401');

    expect(mockBack).toHaveBeenCalled();
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c2/panel');
    const t = todo(raiz);
    expect(t).toContain('Tu contrato empieza el 1 de febrero de 2027');
    // Nada del contrato anterior en el panel del programado.
    expect(t).not.toContain('Debes octubre');
    expect(t).not.toContain('Bancolombia ahorros 123-456');
  });
});

describe('Mi panel ACTIVO', () => {
  // "Faltan N días" y el avance del contrato dependen de hoy: reloj fijo (2 de octubre de 2026).
  beforeEach(() => fijarReloj());
  afterEach(() => restaurarReloj());

  const conCuenta = (panel: object = PANEL_ACTIVO, extra: object = {}) =>
    montarContrato('c1', { panel, detalle: DETALLE, 'estado-cuenta': CUENTA, ...extra });
  const cuentaDe = (periodo: string, estado: 'PENDIENTE' | 'PAGADO') => ({
    ...CUENTA,
    periodos: [
      {
        ...CUENTA.periodos[0],
        periodo: `${periodo}-01T00:00:00.000Z`,
        fechaLimite: `${periodo}-05T00:00:00.000Z`,
        estado,
      },
    ],
  });

  it('tu contrato: una puerta, sin tarjeta de estado ni días restantes', async () => {
    const { raiz } = await montar(<MiPanel />);
    const t = todo(raiz);
    expect(hayBoton(raiz, 'Contrato')).toBe(true);
    expect(t).not.toContain('días restantes');
  });

  it('el mes por pagar: mes del período, fecha límite y monto', async () => {
    conCuenta(PANEL_ACTIVO, { 'estado-cuenta': cuentaDe('2026-11', 'PENDIENTE') });
    const { raiz } = await montar(<MiPanel />);
    const t = todo(raiz);
    expect(t).toContain('Te toca pagar noviembre');
    expect(t).toContain('$1.500.000, hasta el 5 de noviembre');
  });

  it('todo pagado: "Octubre ya está pagado", sin plazo ni envío', async () => {
    conCuenta(
      { ...PANEL_ACTIVO, proximo_periodo: null },
      { 'estado-cuenta': cuentaDe('2026-10', 'PAGADO') },
    );
    const { raiz } = await montar(<MiPanel />);
    expect(todo(raiz)).toContain('Octubre ya está pagado');
    expect(todo(raiz)).not.toContain('Te toca pagar');
    expect(todo(raiz)).not.toMatch(/\| Pagar /);
  });

  it('períodos vencidos: cantidad y total pendiente; con 0 no se muestra la línea', async () => {
    conCuenta({
      ...PANEL_ACTIVO,
      estado_pago: 'en_mora',
      periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 300_000_000 },
    });
    const con = await montar(<MiPanel />);
    expect(todo(con.raiz)).toMatch(/Debes 2 meses.*\$3\.000\.000 en total/);

    conCuenta();
    const sin = await montar(<MiPanel />);
    expect(todo(sin.raiz)).not.toMatch(/Debes \d+ meses/);
  });

  it('cómo pagar: datos de recaudo (texto libre) con su "Copiar datos de pago"', async () => {
    mockParams = { contratoId: 'c1' };
    const { raiz } = await montar(<ComoPagar />);
    expect(todo(raiz)).toContain('Bancolombia ahorros 123-456');
    const copiar = raiz.root.findAll(
      (n) =>
        n.props.accessibilityLabel === 'Copiar datos de pago' &&
        typeof n.props.onPress === 'function',
    )[0];
    await act(async () => copiar.props.onPress());
    expect(mockCopiar).toHaveBeenCalledWith('Bancolombia ahorros 123-456');
  });

  it('datos_recaudo null (y sin llave): lo dice y no hay nada que copiar', async () => {
    montarContrato('c1', {
      panel: PANEL_ACTIVO,
      detalle: { ...DETALLE, datos_recaudo: null },
      'estado-cuenta': CUENTA,
    });
    mockParams = { contratoId: 'c1' };
    const { raiz } = await montar(<ComoPagar />);
    expect(hayBoton(raiz, 'Copiar datos de pago')).toBe(false);
    expect(todo(raiz)).toContain('Pregúntale a Marta a dónde transferirle.');
  });

  it('de «Pagar» a cómo pagar, y de ahí al reporte con el contrato y el mes', async () => {
    const inicio = await montar(<MiPanel />);
    await pulsar(inicio.raiz, 'Pagar');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
    mockParams = { contratoId: 'c1', periodo: '2026-10-01' };
    const { raiz } = await montar(<ComoPagar />);
    await pulsar(raiz, 'Ya pagué');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('la puerta del contrato abre Mi contrato (desde ahí, sus documentos)', async () => {
    const { raiz } = await montar(<MiPanel />);
    await pulsar(raiz, 'Contrato');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
  });
});

describe('Mi panel PROGRAMADO y finalizado', () => {
  it('PROGRAMADO: "Tu contrato empieza el …", sin recaudo ni períodos y sin pedir el detalle', async () => {
    respuestas.lista = [resumen('c2', { estado: 'PROGRAMADO', estado_pago: null })];
    const { raiz } = await montar(<MiPanel />);
    const t = todo(raiz);
    expect(t).toContain('Tu contrato empieza el 1 de febrero de 2027');
    expect(t).not.toContain('Bancolombia');
    expect(t).not.toMatch(/\| Pagar /);
    expect(t).not.toMatch(/Debes/);
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c2');
  });

  it.each([
    ['VENCIDO', 'Tu contrato finalizó.'],
    ['TERMINADO_ANTICIPADAMENTE', 'Tu contrato terminó de forma anticipada.'],
  ] as const)(
    '%s: mensaje y enlace a Mi contrato, sin acta ni liquidación',
    async (estado, msg) => {
      respuestas.lista = [resumen('c1', { estado, estado_pago: null })];
      montarContrato('c1', { panel: { contratoFinalizado: true, estado }, detalle: DETALLE });
      const { raiz } = await montar(<MiPanel />);
      expect(todo(raiz)).toContain(msg);
      expect(todo(raiz)).not.toMatch(/acta|liquidaci/i);
      expect(todo(raiz)).not.toContain('Bancolombia');
      await pulsar(raiz, 'Contrato');
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: '/mi-contrato/[id]',
        params: { id: 'c1' },
      });
    },
  );
});

describe('aislamiento y sin conexión', () => {
  it('404 del panel: "No encontramos este contrato", refresca la lista y ofrece elegir otro', async () => {
    delete respuestas.porContrato.c1.panel;
    const { raiz } = await montar(<MiPanel />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
    expect(llamadasA('/inquilino/contratos')).toBeGreaterThanOrEqual(2);
    expect(todo(raiz)).not.toContain('Debes octubre');
    await pulsar(raiz, 'Ver mis contratos');
    expect(mockPush).toHaveBeenCalledWith('/mis-contratos');
  });

  it('tras el 404 el contrato que ya no está en la lista se reemplaza por el primero', async () => {
    delete respuestas.porContrato.c1.panel;
    montarContrato('c2', {
      panel: { ...PANEL_ACTIVO, contrato_id: 'c2' },
      detalle: DETALLE,
      'estado-cuenta': CUENTA,
    });
    let pedidas = 0;
    mockGet.mockImplementation((url: string) => {
      if (url !== '/inquilino/contratos') return responderGet(url);
      pedidas += 1;
      return Promise.resolve(
        pedidas === 1 ? [resumen('c1'), resumen('c2')] : [resumen('c2', { estado: 'ACTIVO' })],
      );
    });
    const { raiz } = await montar(<MiPanel />);
    // panel 404 → lista nueva → contrato nuevo → su panel
    await esperar();
    await esperar();
    await esperar();
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c2/panel');
    expect(todo(raiz)).toContain('Debes octubre');
  });

  it('el panel sin conexión: aviso y "Probar otra vez" (lectura: se puede repetir)', async () => {
    montarContrato('c1', { panel: new ErrorSinConexion(), detalle: DETALLE });
    const { raiz } = await montar(<MiPanel />);
    expect(todo(raiz)).toMatch(/No pudimos traer/);
    montarContrato('c1', { panel: PANEL_ACTIVO, detalle: DETALLE, 'estado-cuenta': CUENTA });
    await pulsar(raiz, 'Probar otra vez');
    expect(todo(raiz)).toContain('Debes octubre');
  });
});

describe('Agregar contrato con código', () => {
  const VINCULADO = {
    id: 'c2',
    estado: 'ACTIVO',
    fecha_inicio: '2026-09-01T00:00:00.000Z',
    fecha_fin: '2027-08-31T00:00:00.000Z',
    vinculado_en: '2026-10-01T10:00:00.000Z',
    datos_recaudo: null,
    unidad: { id: 'u2', nombre: 'Apto 401', tipo: 'APARTAMENTO' },
    inmueble: { id: 'm2', direccion: 'Carrera 7 # 80-10', ciudad: 'Bogotá' },
  };
  const escribir = (raiz: Raiz, texto: string) =>
    act(async () => {
      raiz.root
        .findAll(
          (n) => n.props.accessibilityLabel === 'Código de acceso' && n.props.onChangeText,
        )[0]
        .props.onChangeText(texto);
    });

  it('etiqueta fuera y «Agregar» en la barra fija', async () => {
    const { raiz } = await montar(<AgregarContrato />);
    expect(textosDe(raiz)).toContain('Código de acceso');
    expect(enBarraFija(raiz, 'Agregar')).toBe(true);
  });

  it('«Pegar el código» llena el campo sin enviarlo; si falla, lo dice', async () => {
    mockPegar.mockResolvedValueOnce('rc ab3d 9kpx').mockRejectedValueOnce(new Error('x'));
    const { raiz } = await montar(<AgregarContrato />);
    await pulsar(raiz, 'Pegar el código');
    expect(campoDe(raiz, 'Código de acceso')?.props.value).toBe('RC-AB3D-9KPX');
    expect(mockPost).not.toHaveBeenCalled();
    await pulsar(raiz, 'Pegar el código');
    expect(todo(raiz)).toContain('No pudimos pegar el código. Puedes escribirlo.');
  });

  it('un código mal formado no se envía y avisa', async () => {
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'abc');
    await pulsar(raiz, 'Agregar');
    expect(mockPost).not.toHaveBeenCalled();
    expect(todo(raiz)).toMatch(/revisa el código/i);
  });

  it('envía el código normalizado (RC-XXXX-XXXX)', async () => {
    mockPost.mockResolvedValueOnce(VINCULADO);
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'rc ab3d 9kpx');
    await pulsar(raiz, 'Agregar');
    expect(mockPost).toHaveBeenCalledWith('/inquilino/contratos/vincular', {
      codigo: 'RC-AB3D-9KPX',
    });
  });

  it('éxito: resumen, lista invalidada, contrato seleccionado y «Ver mi inicio»', async () => {
    mockPost.mockResolvedValueOnce(VINCULADO);
    montarContrato('c2', { panel: { ...PANEL_ACTIVO, contrato_id: 'c2' }, detalle: DETALLE });
    const antes = llamadasA('/inquilino/contratos');
    const { raiz } = await montar(
      <>
        <MiPanel />
        <AgregarContrato />
      </>,
    );
    const llamadasIniciales = llamadasA('/inquilino/contratos');
    expect(llamadasIniciales).toBeGreaterThan(antes);
    await escribir(raiz, 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Agregar');

    const t = todo(raiz);
    expect(t).toContain('Apto 401');
    expect(t).toContain('Carrera 7 # 80-10');
    expect(llamadasA('/inquilino/contratos')).toBeGreaterThan(llamadasIniciales);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c2/panel');

    await pulsar(raiz, 'Ver mi inicio');
    expect(mockDismissAll).toHaveBeenCalled();
  });

  it('PROGRAMADO: avisa que verá los datos de pago cuando empiece', async () => {
    mockPost.mockResolvedValueOnce({ ...VINCULADO, estado: 'PROGRAMADO' });
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Agregar');
    expect(todo(raiz)).toContain('Verás los datos de pago cuando el contrato empiece.');
  });

  it('404: "Código de acceso no válido." (mensaje genérico)', async () => {
    mockPost.mockRejectedValueOnce(error404());
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Agregar');
    expect(todo(raiz)).toContain('Código de acceso no válido.');
  });

  it('429 DEMASIADOS_INTENTOS: mensaje claro con el bloqueo', async () => {
    mockPost.mockRejectedValueOnce(
      new ErrorApi({ status: 429, codigo: 'DEMASIADOS_INTENTOS', mensaje: 'x' }),
    );
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Agregar');
    expect(todo(raiz)).toContain('15 minutos');
  });

  it('el doble toque hace una sola llamada', async () => {
    mockPost.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'RC-AB3D-9KPX');
    const boton = botonDe(raiz, 'Agregar');
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('sin respuesta: avisa y se puede reintentar directo (la ruta es idempotente)', async () => {
    mockPost.mockRejectedValueOnce(new ErrorSinConexion()).mockResolvedValueOnce(VINCULADO);
    const { raiz } = await montar(<AgregarContrato />);
    await escribir(raiz, 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Agregar');
    expect(todo(raiz)).toMatch(/No hay conexión/);
    await pulsar(raiz, 'Agregar');
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(todo(raiz)).toContain('Carrera 7 # 80-10');
  });
});

describe('vinculación pendiente tras "ya tengo cuenta"', () => {
  it('al terminar invalida la lista y selecciona el contrato vinculado', async () => {
    guardarCodigoPendiente('RC-AB3D-9KPX');
    respuestas.lista = [resumen('c1')];
    mockPost.mockImplementationOnce(async () => {
      // La lista inicial ya se pidió con solo c1; el servidor agrega c2 al vincular.
      await new Promise<void>((r) => setTimeout(r, 5));
      respuestas.lista = [resumen('c1'), resumen('c2')];
      montarContrato('c2', { panel: { ...PANEL_ACTIVO, contrato_id: 'c2' }, detalle: DETALLE });
      return {
        id: 'c2',
        estado: 'ACTIVO',
        fecha_inicio: '2026-09-01T00:00:00.000Z',
        fecha_fin: '2027-08-31T00:00:00.000Z',
        vinculado_en: '2026-10-01T10:00:00.000Z',
        datos_recaudo: null,
        unidad: { id: 'u2', nombre: 'Apto 401', tipo: 'APARTAMENTO' },
        inmueble: { id: 'm2', direccion: 'Carrera 7 # 80-10', ciudad: 'Bogotá' },
      };
    });
    const { raiz } = await montar(<MiPanel />);
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c2/panel');
    expect(todo(raiz)).toContain('Apto 401, Carrera 7 # 80-10');
  });
});

describe('Mi contrato', () => {
  it('la foto del lugar se renueva una sola vez y vive solo en memoria', async () => {
    const conFoto = (uri: string) => ({ ...DETALLE, unidad: { id: 'u1', foto_principal_url: uri } });
    montarContrato('c1', { detalle: conFoto('https://b.test/contrato.jpg?token=A') });
    mockParams = { id: 'c1' };
    const { raiz } = await montar(<MiContrato />);
    const imagen = () => raiz.root.findAll((n) => n.props.source?.uri?.includes('contrato.jpg') && n.props.onError)[0];
    expect(imagen().props.source.uri).toBe('https://b.test/contrato.jpg?token=A');
    expect(imagen().props.cachePolicy).toBe('memory');

    montarContrato('c1', { detalle: conFoto('https://b.test/contrato.jpg?token=B') });
    await act(async () => imagen().props.onError());
    await esperar();
    expect(imagen().props.source.uri).toBe('https://b.test/contrato.jpg?token=B');
    await act(async () => imagen().props.onError());
    await esperar();
    expect(imagen()).toBeUndefined();
    expect(llamadasA('/inquilino/contratos/c1')).toBe(2);
  });

  // El avance y los días restantes dependen de hoy: reloj fijo (2 de octubre de 2026).
  beforeEach(() => {
    mockParams = { id: 'c1' };
    fijarReloj();
  });
  afterEach(() => restaurarReloj());

  /** Cláusula → texto en la hoja de «Leer o enviar el contrato». */
  const enLaHoja = async () => {
    const { raiz } = await montar(<LeerContrato />);
    return { raiz, t: todo(raiz) };
  };

  it('cuánto paga, cuánto falta, desde y hasta cuándo, y con quién', async () => {
    const { raiz } = await montar(<MiContrato />);
    expect(todo(raiz)).toContain('Tu contrato | Hasta diciembre de 2026');
    // Cuánto, qué día, dónde y con quién se leen en «Leer o enviar».
    const { t: hoja } = await enLaHoja();
    expect(hoja).toContain('Apto 302, Calle 45 # 12-30');
    expect(hoja).toContain('$1.500.000 cada mes, a más tardar el día 5.');
    expect(hoja).toContain('Marta Ríos');
    // Cuánto falta, en «Me quiero ir».
    const irme = (await montar(<Irme />)).raiz;
    const t = todo(irme);
    expect(t).toContain('1 de enero de 2026');
    expect(t).toContain('31 de diciembre de 2026');
    expect(t).toContain('Faltan 2 meses');
    expect(t).toContain('En los últimos 3 meses Marta puede alargarlo.');
    const barra = irme.root.find(
      (n) => typeof n.type === 'string' && n.props.testID === 'plazo-contrato',
    );
    expect(barra.props.accessibilityValue.now).toBe(75);
    const volver = raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Volver' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => volver.props.onPress());
    expect(mockBack).toHaveBeenCalled();
  });

  it.each([
    ['PROGRAMADO', 'Desde enero de 2026'],
    ['VENCIDO', 'Tu contrato terminó'],
    ['TERMINADO_ANTICIPADAMENTE', 'Tu contrato terminó antes'],
  ] as const)('%s: dice «%s» en lugar de lo que falta', async (estado, texto) => {
    montarContrato('c1', { detalle: { ...DETALLE, estado } });
    const { raiz } = await montar(<MiContrato />);
    expect(textosDe(raiz)).toContain(texto);
    expect(todo(raiz)).not.toContain('Faltan');
  });

  it('desde el contrato: leerlo, las fotos, el paz y salvo y cómo irse', async () => {
    const { raiz } = await montar(<MiContrato />);
    for (const [fila, pantalla] of [
      ['Leer o enviar', 'leer'],
      ['Fotos de entrega', 'fotos'],
      ['Paz y salvo', 'paz-y-salvo'],
      ['Me quiero ir', 'irme'],
    ]) {
      await pulsar(raiz, fila);
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: `/mi-contrato/[id]/${pantalla}`,
        params: { id: 'c1' },
      });
    }
  });

  it('sin fotos de entrega no hay puerta; con el contrato terminado siguen los documentos', async () => {
    montarContrato('c1', { detalle: { ...DETALLE, estado: 'VENCIDO', fotos_entrega: [] } });
    const { raiz } = await montar(<MiContrato />);
    expect(hayBoton(raiz, 'Fotos de entrega')).toBe(false);
    expect(hayBoton(raiz, 'Leer o enviar')).toBe(true);
    expect(hayBoton(raiz, 'Paz y salvo')).toBe(true);
    expect(todo(raiz)).not.toMatch(/\| Pagar /);
  });

  it('la hoja: arriendo, día y forma de pago, depósito, fechas y las partes', async () => {
    const { t } = await enLaHoja();
    expect(t).toContain('$1.500.000 cada mes, a más tardar el día 5.');
    expect(t).toContain('Transferencia');
    expect(t).toContain('$3.000.000.');
    expect(t).toContain('Del 1 de enero de 2026 al 31 de diciembre de 2026.');
    expect(t).toContain('Marta Ríos');
    expect(t).toContain('Camilo Pardo');
    // Lo que el portal no trae no se afirma (respaldo y reglas particulares).
    expect(t).not.toMatch(/Respaldo|Reglas|Sin codeudor/);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1');
  });

  it('sin depósito ni recaudo (null): no salen ni en la hoja ni en el contrato', async () => {
    montarContrato('c1', { detalle: { ...DETALLE, deposito_centavos: null, datos_recaudo: null } });
    const { t } = await enLaHoja();
    expect(t).not.toContain('Depósito');
    expect(t).not.toContain('Bancolombia');
    const { raiz } = await montar(<MiContrato />);
    expect(todo(raiz)).not.toContain('Dónde se paga');
  });

  // Copiarlos está en «¿Cómo pago?» (miPanelInquilino).
  it('con datos de recaudo: la hoja dice dónde se paga', async () => {
    expect((await enLaHoja()).t).toContain('Bancolombia ahorros 123-456');
  });

  it('las subidas del arriendo, con su porcentaje', async () => {
    const { t } = await enLaHoja();
    expect(t).toContain('Última subida');
    expect(t).toContain(
      'De $1.428.571,43 a $1.500.000 desde el 1 de junio de 2026 (5 %).',
    );
  });

  it('fotos de entrega por zona; sin URL se ve el dibujo; ignora las de devolución', async () => {
    const { raiz } = await montar(<FotosDeEntrega />);
    const t = todo(raiz);
    expect(t).toContain('Así recibiste el lugar');
    expect(t).toContain('2 fotos');
    expect(t).toContain('Sala');
    expect(t).toContain('Cocina');
    const fotos = raiz.root.findAll(
      (n) => typeof n.type !== 'string' && /^http/.test(String(n.props.source?.uri ?? '')),
    );
    expect(new Set(fotos.map((n) => n.props.source.uri))).toEqual(
      new Set(['https://b.test/f1.jpg?token=FOTO1']),
    );
    expect(t).not.toContain('Baño devuelto');
  });

  it('documentos: pide la lista fresca antes de descargar y comparte; una URL nula es "Archivo no disponible"', async () => {
    montarContrato('c1', {
      detalle: {
        ...DETALLE,
        documentos: [
          DOC,
          { ...DOC, id: 'd2', tipo: 'OTROSI_INCREMENTO', version: 2, url_firmada: null },
        ],
      },
      documentos: [{ ...DOC, url_firmada: 'https://b.test/s/doc1.pdf?token=SECRETO2' }],
    });
    const { raiz } = await montar(<LeerContrato />);
    const [lista] = raiz.root.findAll(
      (n) => typeof n.type === 'string' && n.props.testID === 'lista-documentos',
    );
    const enLista = lista
      .findAll((n) => typeof n.props.children === 'string')
      .map((n) => n.props.children)
      .join(' | ');
    expect(enLista).toContain('Otrosí por incremento');
    expect(enLista).toContain('Versión 2, 1 de enero de 2026');
    const fila = raiz.root.findAll(
      (n) => typeof n.type !== 'string' && n.props.testID === 'documento-anterior',
    )[0];
    expect(fila.props.detalle).toContain('Archivo no disponible');
    expect(fila.props.onPress).toBeUndefined();

    await pulsar(raiz, 'Ver o enviar el PDF');

    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/documentos');
    expect(mockDescargar).toHaveBeenCalledTimes(1);
    expect(mockDescargar.mock.calls[0][0]).toContain('SECRETO2');
    expect(mockCompartir).toHaveBeenCalled();
  });

  it('nunca usa pdf_contrato_url (obsoleto)', async () => {
    const { raiz } = await montar(<LeerContrato />);
    await pulsar(raiz, 'Ver o enviar el PDF');
    expect(mockDescargar).toHaveBeenCalled();
    for (const [url] of mockDescargar.mock.calls) expect(String(url)).not.toContain('VIEJO');
    expect(todo(raiz)).not.toContain('obsoleto');
  });

  it('terminación y aviso se ven como información; con el contrato finalizado no hay botones', async () => {
    montarContrato('c1', {
      detalle: {
        ...DETALLE,
        estado: 'VENCIDO',
        terminacion_anticipada: {
          estado: 'SOLICITADA',
          solicitada_por: 'ARRENDADOR',
          solicitada_en: '2026-10-01T15:00:00.000Z',
          motivo: 'Mudanza',
          fecha_efectiva: '2026-11-30T00:00:00.000Z',
          confirmada_por: null,
          confirmada_en: null,
          puede_confirmar: true,
          puede_cancelar: false,
        },
        aviso_no_renovacion: {
          estado: 'DADO',
          dado_por: 'INQUILINO',
          dado_en: '2026-09-01T15:00:00.000Z',
          motivo: null,
          puede_dar: false,
          puede_cancelar: true,
        },
      },
    });
    const { raiz } = await montar(<MiContrato />);
    const t = todo(raiz);
    expect(t).toContain('Terminación anticipada solicitada por el arrendador');
    expect(t).toContain('Fecha efectiva: 30/11/2026');
    expect(t).toContain('Motivo: Mudanza');
    expect(t).toContain('Aviso de no renovación dado por el inquilino');
    for (const titulo of [
      'Revisar la solicitud',
      'Cancelar mi solicitud',
      'Me quiero ir',
      'Cancelar mi aviso',
    ]) {
      expect(hayBoton(raiz, titulo)).toBe(false);
    }
  });

  it('un enlace viejo con seccion=documentos sigue abriendo el contrato, con sus documentos', async () => {
    mockParams = { id: 'c1', seccion: 'documentos' };
    const { raiz } = await montar(<MiContrato />);
    await pulsar(raiz, 'Leer o enviar');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/leer',
      params: { id: 'c1' },
    });
  });

  it('404: "No encontramos este contrato", refresca la lista y "Volver"', async () => {
    mockParams = { id: 'zzz' };
    const { raiz } = await montar(<MiContrato />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
    expect(llamadasA('/inquilino/contratos')).toBeGreaterThanOrEqual(1);
    expect(todo(raiz)).not.toContain('Bancolombia');
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  it('sin conexión: aviso y "Probar otra vez"', async () => {
    montarContrato('c1', { detalle: new ErrorSinConexion() });
    const { raiz } = await montar(<MiContrato />);
    expect(todo(raiz)).toMatch(/No pudimos traer/);
    montarContrato('c1', { detalle: DETALLE });
    await pulsar(raiz, 'Probar otra vez');
    expect(todo(raiz)).toContain('Hasta diciembre de 2026');
  });

  it('cada contrato pide solo lo suyo: c2 no muestra el recaudo de c1', async () => {
    mockParams = { id: 'c2' };
    montarContrato('c2', {
      detalle: { ...DETALLE, contratoId: 'c2', datos_recaudo: null, forma_pago: 'Efectivo' },
    });
    const { raiz } = await montar(<LeerContrato />);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c2');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1');
    expect(todo(raiz)).toContain('Efectivo');
    expect(todo(raiz)).not.toContain('Bancolombia');
  });
});

// El estado de cuenta vive ahora en «Mis pagos» (v6): la pantalla vieja solo lleva allá.
describe('Estado de cuenta del inquilino, en Mis pagos', () => {
  beforeEach(() => {
    mockParams = { id: 'c1' };
    fijarReloj();
  });
  afterEach(() => restaurarReloj());

  const abrirMes = async (raiz: Raiz, mes: string) => {
    const [ventana] = raiz.root.findAll(
      (n) => n.props.testID === `mes-${mes}` && typeof n.props.onPress === 'function',
    );
    await act(async () => ventana.props.onPress());
    const destino = { pathname: '/mi-contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: mes } };
    expect(mockPush).toHaveBeenLastCalledWith(destino);
    mockParams = destino.params;
    const { raiz: delMes } = await montar(<UnMes />);
    // El contrato, sus cuentas y lo enviado se piden uno después de otro.
    await act(async () => void (await new Promise((r) => setTimeout(r, 60))));
    return delMes;
  };

  it('la frase de cómo va, un mes por ventana y lo que dice al tocarlo', async () => {
    const { raiz } = await montar(<PagosInquilino />);
    const t = todo(raiz);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/estado-cuenta');
    expect(t).toContain('Debes octubre');
    const mes = todo(await abrirMes(raiz, '2026-10'));
    expect(mes).toContain('$1.500.000');
    expect(mes).toContain('5 de octubre');
  });

  it('«Pagar» solo en los meses que hoy se pueden reportar; EN_REVISION lleva a lo enviado', async () => {
    montarContrato('c1', {
      detalle: DETALLE,
      panel: PANEL_ACTIVO,
      'estado-cuenta': {
        estadoPago: 'en_mora',
        periodos: [
          {
            ...CUENTA.periodos[0],
            periodo: '2026-09-01T00:00:00.000Z',
            estado: 'PAGADO',
            montoAprobadoCentavos: 150_000_000,
          },
          CUENTA.periodos[0],
          { ...CUENTA.periodos[0], periodo: '2026-11-01T00:00:00.000Z', estado: 'EN_REVISION' },
        ],
      },
    });
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(await abrirMes(raiz, '2026-09'))).not.toMatch(/\| Pagar /);
    expect(todo(await abrirMes(raiz, '2026-11'))).not.toMatch(/\| Pagar /);
    await pulsar(await abrirMes(raiz, '2026-10'), 'Pagar octubre');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('con el contrato PROGRAMADO no se ofrece pagar', async () => {
    respuestas.lista = [resumen('c1', { estado: 'PROGRAMADO', estado_pago: null })];
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).toContain('Todavía no hay cobros');
    expect(todo(raiz)).not.toMatch(/\| Pagar /);
  });

  it('la pantalla vieja lleva a Mis pagos; con un contrato ajeno no redirige y lo dice', async () => {
    await montar(<EstadoCuentaInquilino />);
    expect(mockRedirigir).toHaveBeenLastCalledWith('/pagos');
    mockRedirigir.mockClear();
    mockParams = { id: 'zzz' };
    const { raiz } = await montar(<EstadoCuentaInquilino />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
    expect(mockRedirigir).not.toHaveBeenCalled();
    expect(llamadasA('/inquilino/contratos')).toBeGreaterThanOrEqual(1);
  });

  it('sin conexión: aviso y "Probar otra vez"', async () => {
    montarContrato('c1', { panel: PANEL_ACTIVO, 'estado-cuenta': new ErrorSinConexion() });
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).toMatch(/No pudimos traer/);
    montarContrato('c1', { panel: PANEL_ACTIVO, 'estado-cuenta': CUENTA });
    await pulsar(raiz, 'Probar otra vez');
    expect(todo(raiz)).toContain('Debes octubre');
  });
});

describe('Más y cierre de sesión', () => {
  function Sonda({ alLeer }: { alLeer: (v: ReturnType<typeof useContratoSeleccionado>) => void }) {
    alLeer(useContratoSeleccionado());
    return <Text>sonda</Text>;
  }

  it('ofrece "Mi perfil" y "Cerrar sesión"', async () => {
    const { raiz } = await montar(<MasInquilino />);
    expect(hayBoton(raiz, 'Cerrar sesión')).toBe(true);
    expect(hayBoton(raiz, 'Mi perfil')).toBe(true);
  });

  it('filas agrupadas: "Mis contratos" abre la lista y "Cerrar sesión" va al final', async () => {
    const { raiz } = await montar(<MasInquilino />);
    const t = textosDe(raiz);
    expect(t.indexOf('Mis contratos')).toBeGreaterThan(-1);
    expect(t.indexOf('Cerrar sesión')).toBe(
      Math.max(...['Mi perfil', 'Mis contratos', 'Cerrar sesión'].map((x) => t.indexOf(x))),
    );
    expect(ordenDe(raiz, ['grupo-cuenta', 'grupo-sesion'])).toEqual([
      'grupo-cuenta',
      'grupo-sesion',
    ]);
    await pulsar(raiz, 'Mis contratos');
    expect(mockPush).toHaveBeenCalledWith('/mis-contratos');
  });

  it('cerrar sesión limpia el contrato seleccionado', async () => {
    let valor!: ReturnType<typeof useContratoSeleccionado>;
    const { raiz } = await montar(
      <>
        <Sonda alLeer={(v) => (valor = v)} />
        <MasInquilino />
      </>,
    );
    await act(async () => valor.seleccionar('c2'));
    expect(valor.contratoId).toBe('c2');

    await pulsar(raiz, 'Cerrar sesión');

    expect(valor.contratoId).toBe('c1');
  });
});

describe('contrato seleccionado: Provider', () => {
  function Sonda({ alLeer }: { alLeer: (v: ReturnType<typeof useContratoSeleccionado>) => void }) {
    alLeer(useContratoSeleccionado());
    return <Text>sonda</Text>;
  }

  it('por defecto el primero; seleccionar cambia; un id que sale de la lista vuelve al primero', async () => {
    let valor!: ReturnType<typeof useContratoSeleccionado>;
    const { cliente } = await montar(<Sonda alLeer={(v) => (valor = v)} />);
    expect(valor.contratoId).toBe('c1');
    await act(async () => valor.seleccionar('c2'));
    expect(valor.contratoId).toBe('c2');

    respuestas.lista = [resumen('c1')];
    await act(async () => {
      await cliente.invalidateQueries({ queryKey: ['inquilino', 'contratos'] });
    });
    await esperar();
    expect(valor.contratoId).toBe('c1');
  });

  it('sin contratos: contratoId es null', async () => {
    respuestas.lista = [];
    let valor!: ReturnType<typeof useContratoSeleccionado>;
    await montar(<Sonda alLeer={(v) => (valor = v)} />);
    expect(valor.contratoId).toBeNull();
  });
});

// Con el contrato activo, llamar a quien arrienda está en el Inicio (inicio.test y miPanelInquilino).
describe('P1-A1: Mi contrato muestra al arrendador (B-89) si todavía no empieza', () => {
  beforeEach(() => {
    mockParams = { id: 'c1' };
    fijarReloj();
  });
  afterEach(() => restaurarReloj());

  it('nombre del arrendador y "Llamar" abre tel: con su teléfono', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    montarContrato('c1', {
      detalle: {
        ...DETALLE,
        estado: 'PROGRAMADO',
        arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: null },
      },
    });
    const { raiz } = await montar(<MiContrato />);
    expect(todo(raiz)).toContain('Quien te arrienda');
    expect(todo(raiz)).toContain('Marta Ríos');
    await pulsar(raiz, 'Llamar');
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir).toHaveBeenCalledWith('tel:3001112233');
  });

  it('el número se limpia de espacios y guiones y conserva el +', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    montarContrato('c1', {
      detalle: {
        ...DETALLE,
        estado: 'PROGRAMADO',
        arrendador: { nombre: 'Marta Ríos', telefono: '+57 300 111-2233', llave_breb: null },
      },
    });
    const { raiz } = await montar(<MiContrato />);
    await pulsar(raiz, 'Llamar');
    expect(abrir).toHaveBeenCalledWith('tel:+573001112233');
  });

  it('sin teléfono no hay botón "Llamar", pero sí el nombre', async () => {
    montarContrato('c1', {
      detalle: {
        ...DETALLE,
        estado: 'PROGRAMADO',
        arrendador: { nombre: 'Marta Ríos', telefono: '', llave_breb: null },
      },
    });
    const { raiz } = await montar(<MiContrato />);
    expect(todo(raiz)).toContain('Marta Ríos');
    expect(hayBoton(raiz, 'Llamar')).toBe(false);
  });
});
