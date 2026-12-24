// Pagos del arrendador (v6): la pestaña Pagos sin pestañas internas (lo que deben, lo que toca revisar, mes a mes y
// los enlaces), «Pagos que no aprobaste» y «Revisar el pago» (comprobante, si el valor es el correcto, hoja de aprobar,
// resultado y respuesta con motivo). La lógica no cambia: mismas mutaciones, recuperación tras «sin respuesta», 409,
// URL firmada siempre fresca y pagos ya procesados en solo lectura.
import { Alert } from 'react-native';
import { act } from 'react-test-renderer';

import { vibrarAdvertencia, vibrarExito } from '../componentes/v6/vibrar';
import PagosArrendador from '../../app/(arrendador)/(pestanas)/pagos-arrendador';
import DetallePago from '../../app/(arrendador)/pago/[id]';
import PagosNoAprobados from '../../app/(arrendador)/pagos-no-aprobados';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type { PagoRespuesta } from '../api/pagos';
import type { PanelArrendador } from '../api/panel';
import { crearToken } from '../pruebas/crearToken';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import {
  botonDe,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPatch = jest.fn();
const mockPost = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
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
// Con «quitar animaciones» las hojas y las ventanas no se mueven (los gestos siguen igual).
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../componentes/v6/usePreferenciaMovimiento', () => ({
  usePreferenciaMovimiento: () => true,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('expo-linking', () => ({ openURL: jest.fn().mockResolvedValue(true) }));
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
    patch: (...a: unknown[]) => mockPatch(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

// ---- Datos ----

const CONTRATO: PagoRespuesta['contrato'] = {
  id: 'c1',
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  canon_centavos: 100_000_000,
  dia_pago: 5,
  forma_pago: 'Transferencia',
  deposito_centavos: null,
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  estado: 'ACTIVO',
  unidad: {
    id: 'u1',
    inmueble_id: 'm1',
    nombre: 'Apto 302',
    tipo: 'APARTAMENTO',
    metros_cuadrados: null,
    numero_habitaciones: null,
    numero_banos: null,
    canon_base_centavos: 100_000_000,
    ocupantes_maximos: null,
    acepta_mascotas: false,
    uso_permitido: 'RESIDENCIAL',
    foto_principal_url: null,
    creado_en: '2026-01-01T00:00:00.000Z',
    inmueble: { id: 'm1', direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  },
  inquilino: { id: 'i1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
};

const pago = (id: string, extra: Partial<PagoRespuesta> = {}): PagoRespuesta => ({
  id,
  arrendador_id: 'a1',
  contrato_id: 'c1',
  monto_centavos: 60_000_000,
  fecha_reportada: '2026-10-06T00:00:00.000Z',
  periodo: '2026-10-01T00:00:00.000Z',
  estado: 'PENDIENTE',
  motivo_rechazo: null,
  mensaje_rechazo: null,
  referencia: 'REF-AAAAA-BBBBB',
  creado_en: '2026-10-06T15:00:00.000Z',
  actualizado_en: '2026-10-06T15:00:00.000Z',
  comprobante_url: 'https://b.test/s/comp.png?token=SECRETO1',
  comprobante_tipo: 'IMAGEN',
  periodo_cuenta: {
    canon_vigente_centavos: 100_000_000,
    fecha_limite: '2026-10-05T00:00:00.000Z',
    monto_aprobado_centavos: 40_000_000,
    estado: 'EN_REVISION',
  },
  contrato: CONTRATO,
  ...extra,
});

const otroInquilino = (nombre: string, unidad = 'Apto 302'): PagoRespuesta['contrato'] => ({
  ...CONTRATO,
  unidad: { ...CONTRATO.unidad, nombre: unidad },
  inquilino: { ...CONTRATO.inquilino, id: `i-${nombre}`, nombre },
});

const conEstado = (estado: 'PAGADO' | 'PARCIAL' | 'VENCIDO' | 'PENDIENTE' | 'EN_REVISION') => ({
  canon_vigente_centavos: 100_000_000,
  fecha_limite: '2026-10-05T00:00:00.000Z',
  monto_aprobado_centavos: estado === 'PAGADO' ? 100_000_000 : 40_000_000,
  estado,
});

/** El pago tal como lo responde el servidor al aprobar: APROBADO y el período recalculado. */
const aprobado = (estadoPeriodo: 'PAGADO' | 'PARCIAL' = 'PAGADO', extra: Partial<PagoRespuesta> = {}) =>
  pago('p1', { estado: 'APROBADO', periodo_cuenta: conEstado(estadoPeriodo), ...extra });
const rechazado = (estadoPeriodo: 'VENCIDO' | 'PENDIENTE' | 'EN_REVISION' | 'PAGADO' = 'VENCIDO') =>
  pago('p1', {
    estado: 'RECHAZADO',
    motivo_rechazo: 'PAGO_NO_VISIBLE',
    periodo_cuenta: conEstado(estadoPeriodo),
  });

const periodoCuenta = (mes: string, estado: string) => ({
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  fechaLimite: `2026-${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: estado === 'PAGADO' ? 100_000_000 : 0,
});

const contratoLista = (id: string, nombre: string, unidad: string, estado = 'ACTIVO') => ({
  id,
  estado,
  unidad: { id: `u-${id}`, nombre: unidad, tipo: 'APARTAMENTO' },
  inquilino: { id: `i-${id}`, nombre },
});

const datos: {
  lista: Record<string, unknown>;
  pago: unknown;
  panel: PanelArrendador | Error;
  contratos: unknown;
  cuentas: Record<string, unknown>;
} = { lista: {}, pago: pago('p1'), panel: panelEjemplo(), contratos: [], cuentas: {} };

function responder(url: string): Promise<unknown> {
  const m = /^\/pagos\?estado=(\w+)$/.exec(url);
  const c = /^\/contratos\/([\w-]+)\/estado-cuenta$/.exec(url);
  let valor: unknown;
  if (m) valor = datos.lista[m[1]] ?? [];
  else if (url === '/pagos/p1') valor = datos.pago;
  else if (url === '/arrendadores/panel') valor = datos.panel;
  else if (url === '/contratos') valor = datos.contratos;
  else if (c) valor = datos.cuentas[c[1]] ?? { estadoPago: 'al_dia', periodos: [] };
  else valor = new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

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
/** Nodos nativos con ese testID (sin el componente que lo envuelve, que repite las props). */
const porTestID = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const hayTestID = (raiz: Raiz, id: string) => porTestID(raiz, id).length > 0;
/** Los controles tocables con ese testID (el componente con `onPress`, no el nodo nativo), uno por control. */
const pulsables = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function', {
    deep: false,
  });
const porEtiqueta = (raiz: Raiz, etiqueta: string) => {
  const nodo = raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  )[0];
  if (!nodo) throw new Error(`No hay un control "${etiqueta}"`);
  return nodo;
};
const elegir = async (raiz: Raiz, etiqueta: string) => {
  await act(async () => {
    porEtiqueta(raiz, etiqueta).props.onPress();
  });
  await esperar();
};
const hayAprobar = (raiz: Raiz) => hayBoton(raiz, 'Sí, ya me llegó');
const hayRechazar = (raiz: Raiz) => hayTestID(raiz, 'rechazar-con-motivo');
const estadoDe = (raiz: Raiz, testID: string) => porTestID(raiz, testID)[0].props.accessibilityState;
const abrirHojaAprobar = async (raiz: Raiz) => {
  await pulsar(raiz, 'Sí, ya me llegó');
};
/** «Sí, ya me llegó» → hoja de confirmación → «Sí, aprobar». */
const aprobarConfirmando = async (raiz: Raiz) => {
  await abrirHojaAprobar(raiz);
  await pulsar(raiz, 'Sí, aprobar');
};
const abrirFormulario = async (raiz: Raiz) => {
  await act(async () => {
    pulsables(raiz, 'rechazar-con-motivo')[0].props.onPress();
  });
  await esperar();
};
/** La pantalla de «ya quedó» después de aprobar o de contestar. */
const hayResultado = (raiz: Raiz) => hayTestID(raiz, 'resultado-pago');
const PREGUNTA_RECHAZO = '¿Qué pasó con el pago?';
/** Los textos dentro de lo que lleva ese testID. */
const textosEn = (raiz: Raiz, id: string) =>
  porTestID(raiz, id)[0]
    .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
let alerta: jest.SpyInstance;

beforeEach(() => {
  jest.restoreAllMocks();
  jest.mocked(vibrarExito).mockClear();
  jest.mocked(vibrarAdvertencia).mockClear();
  for (const m of [
    mockGet,
    mockPatch,
    mockPost,
    mockPush,
    mockBack,
    mockReplace,
    mockDescargar,
    mockCompartir,
    mockBorrar,
  ])
    m.mockReset();
  mockGet.mockImplementation(responder);
  mockPatch.mockResolvedValue(aprobado());
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/c' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  mockParams = { id: 'p1' };
  datos.lista = {
    PENDIENTE: [
      pago('p1', { contrato: otroInquilino('Camilo Pardo') }),
      pago('p2', { contrato: otroInquilino('Laura Gómez'), monto_centavos: 100_000_000 }),
    ],
    RECHAZADO: [pago('p4', { estado: 'RECHAZADO', contrato: otroInquilino('Sofía Lara') })],
  };
  datos.pago = pago('p1');
  datos.panel = panelEjemplo();
  datos.contratos = [];
  datos.cuentas = {};
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

// ---------------------------------------------------------------------------------------------

describe('pestaña Pagos: la cabecera y lo que toca revisar', () => {
  it('sin pestañas internas: lo que toca revisar, mes a mes y los enlaces, todo en la misma pantalla', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await esperar();
    expect(mockGet).toHaveBeenCalledWith('/pagos?estado=PENDIENTE');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Pagos', 'Te toca revisar', 'Mes a mes', 'Más']),
    );
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'tab')).toHaveLength(0);
    // Los no aprobados viven en su pantalla: aquí no se piden.
    expect(llamadasA('/pagos?estado=RECHAZADO')).toBe(0);
  });

  it('arriba, cuánto le deben según el Panel; sin deuda, «Nadie te debe»', async () => {
    datos.panel = panelEjemplo({
      mora: { contratos: 2, periodos: 3, total_centavos: 210_000_000 },
      morosos: [morosoEjemplo(), morosoEjemplo({ contrato_id: 'm2' })],
    });
    let { raiz } = await montar(<PagosArrendador />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Te deben', '$2.100.000', 'En 2 arriendos atrasados']),
    );
    datos.panel = panelEjemplo({
      ocupacion: { ...panelEjemplo().ocupacion, unidades: 2, ocupadas: 1 },
    });
    ({ raiz } = await montar(<PagosArrendador />));
    expect(textosDe(raiz)).toContain('Nadie te debe');
  });

  it('si el Panel falla, los pagos por revisar se ven igual y no se dice nada de deudas', async () => {
    datos.panel = new ErrorSinConexion();
    const { raiz } = await montar(<PagosArrendador />);
    expect(todo(raiz)).toContain('Camilo Pardo');
    expect(todo(raiz)).not.toMatch(/Te deben|Nadie te debe/);
  });

  it('«Lo que has recibido» y «Pagos que no aprobaste» abren sus pantallas', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await pulsar(raiz, 'Lo que has recibido');
    expect(mockPush).toHaveBeenLastCalledWith('/ingresos');
    await pulsar(raiz, 'Pagos que no aprobaste');
    expect(mockPush).toHaveBeenLastCalledWith('/pagos-no-aprobados');
  });

  it('cada fila: nombre, mes, valor y cuándo llegó; toda la fila es tocable y se oye con su unidad', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Camilo Pardo',
        'Laura Gómez',
        'Octubre, $600.000\nLlegó el 6 oct',
        'Octubre, $1.000.000\nLlegó el 6 oct',
      ]),
    );
    const filas = porTestID(raiz, 'fila-pago');
    expect(filas).toHaveLength(2);
    expect(filas[0].props.accessibilityLabel).toBe(
      'Camilo Pardo, Apto 302, Octubre, $600.000, Llegó el 6 oct',
    );
    expect(pulsables(raiz, 'fila-pago')).toHaveLength(2); // toda la fila es el control
    // Sin el saldo esperado en la lista: eso se ve al revisar.
    expect(todo(raiz)).not.toMatch(/esperado/i);
  });

  it('la imagen de la fila es la foto del lugar, solo en memoria; el comprobante no se carga en la lista', async () => {
    const conFoto = otroInquilino('Camilo Pardo');
    datos.lista = {
      PENDIENTE: [
        pago('p1', {
          contrato: {
            ...conFoto,
            unidad: { ...conFoto.unidad, foto_principal_url: 'https://b.test/s/u.jpg?token=FOTO1' },
          },
        }),
      ],
    };
    const { raiz } = await montar(<PagosArrendador />);
    const fotos = raiz.root.findAll(
      (n) => n.props.source?.uri?.includes('FOTO1') && n.props.cachePolicy !== undefined,
    );
    expect(fotos.length).toBeGreaterThan(0);
    for (const f of fotos) expect(f.props.cachePolicy).toBe('memory');
    expect(raiz.root.findAll((n) => n.props.source?.uri?.includes('SECRETO1'))).toHaveLength(0);
  });

  it('el orden es el del servidor', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    const t = textosDe(raiz);
    expect(t.indexOf('Camilo Pardo')).toBeLessThan(t.indexOf('Laura Gómez'));
  });

  it('tocar una fila abre «Revisar el pago»', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await act(async () => pulsables(raiz, 'fila-pago')[1].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p2' } });
  });

  it('sin comprobantes: estado vacío con una frase concreta', async () => {
    datos.lista = {};
    const { raiz } = await montar(<PagosArrendador />);
    expect(todo(raiz)).toContain('Ya revisaste todo');
  });

  it('error al cargar: aviso y «Reintentar»', async () => {
    mockGet.mockImplementation((url: string) =>
      url === '/pagos?estado=PENDIENTE' ? Promise.reject(new ErrorSinConexion()) : responder(url),
    );
    const { raiz } = await montar(<PagosArrendador />);
    expect(todo(raiz)).toMatch(/No hay conexión/);
    mockGet.mockImplementation(responder);
    await pulsar(raiz, 'Reintentar');
    expect(todo(raiz)).toContain('Camilo Pardo');
  });

  it('mientras carga muestra un esqueleto', async () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<PagosArrendador />);
    expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Cargando').length).toBeGreaterThan(0);
  });
});

describe('pestaña Pagos: Mes a mes', () => {
  const preparar = () => {
    datos.lista = { PENDIENTE: [pago('p9', { contrato_id: 'c2' })] };
    datos.panel = panelEjemplo({
      mora: { contratos: 1, periodos: 2, total_centavos: 200_000_000 },
      morosos: [
        morosoEjemplo({
          contrato_id: 'c1',
          inquilino: { nombre: 'Camilo Pardo' },
          unidad: { id: 'u-c1', nombre: 'Apto 302' },
          periodos: 2,
        }),
      ],
    });
    datos.contratos = [
      contratoLista('c4', 'Zoe Paz', 'Casa'),
      contratoLista('c2', 'Laura Gómez', 'Apto 101'),
      contratoLista('c1', 'Camilo Pardo', 'Apto 302'),
      contratoLista('c3', 'Ex Inquilino', 'Apto 9', 'TERMINADO_ANTICIPADAMENTE'),
    ];
    datos.cuentas = {
      c1: {
        estadoPago: 'en_mora',
        periodos: [
          periodoCuenta('07', 'PAGADO'),
          periodoCuenta('08', 'PAGADO'),
          periodoCuenta('09', 'VENCIDO'),
          periodoCuenta('10', 'VENCIDO'),
        ],
      },
      c2: {
        estadoPago: 'al_dia',
        periodos: [periodoCuenta('09', 'PAGADO'), periodoCuenta('10', 'EN_REVISION')],
      },
      c4: { estadoPago: 'al_dia', periodos: [periodoCuenta('10', 'PAGADO')] },
    };
  };
  const montarPagos = async () => {
    const montado = await montar(<PagosArrendador />);
    await esperar();
    return montado;
  };

  it('primero quien debe, luego quien tiene un pago por revisar y al final los que están al día, en palabras', async () => {
    preparar();
    const { raiz } = await montarPagos();
    expect(porTestID(raiz, 'fila-inquilino').map((f) => f.props.accessibilityLabel)).toEqual([
      'Camilo Pardo, Apto 302. Debe 2 meses',
      'Laura Gómez, Apto 101. Por revisar',
      'Zoe Paz, Casa. Al día',
    ]);
    expect(textosDe(raiz)).not.toContain('Ex Inquilino');
    expect(mockGet).toHaveBeenCalledWith('/contratos/c1/estado-cuenta');
    expect(mockGet).toHaveBeenCalledWith('/contratos/c2/estado-cuenta');
    expect(mockGet).not.toHaveBeenCalledWith('/contratos/c3/estado-cuenta');
    // Los meses, encima de las ventanas, solo para la vista.
    expect(porTestID(raiz, 'meses-cabecera')[0].props.accessibilityElementsHidden).toBe(true);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['jul', 'ago', 'sep', 'oct']));
  });

  it('tocar a alguien abre sus pagos', async () => {
    preparar();
    const { raiz } = await montarPagos();
    await act(async () => pulsables(raiz, 'fila-inquilino')[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('muchos al día: quedan detrás de un enlace; al abrirlo pide 12 estados de cuenta y dice «y N más»', async () => {
    datos.lista = {};
    datos.contratos = Array.from({ length: 14 }, (_, i) =>
      contratoLista(`k${i + 1}`, `Inquilino ${i + 1}`, `Apto ${i + 1}`),
    );
    const pedidas = () => mockGet.mock.calls.filter(([u]) => /estado-cuenta$/.test(u as string));
    const { raiz } = await montarPagos();
    expect(porTestID(raiz, 'fila-inquilino')).toHaveLength(0);
    expect(pedidas()).toHaveLength(0);
    await pulsar(raiz, 'Ver a los que están al día (14)');
    expect(pedidas()).toHaveLength(12);
    expect(porTestID(raiz, 'fila-inquilino')).toHaveLength(12);
    await pulsar(raiz, 'y 2 más. Ver en Contratos');
    expect(mockPush).toHaveBeenCalledWith('/contratos-arrendador');
  });

  it('quien debe siempre se ve, aunque sean más de los que se piden', async () => {
    datos.lista = {};
    datos.panel = panelEjemplo({
      mora: { contratos: 60, periodos: 60, total_centavos: 6_000_000_000 },
      morosos: Array.from({ length: 50 }, (_, i) =>
        morosoEjemplo({ contrato_id: `d${i}`, inquilino: { nombre: `Persona ${i}` } }),
      ),
    });
    const { raiz } = await montarPagos();
    const filas = porTestID(raiz, 'fila-inquilino');
    expect(filas).toHaveLength(50);
    // Sin su estado de cuenta, manda lo que dice el Panel.
    expect(filas[49].props.accessibilityLabel).toBe('Persona 49, Apto 202. Debe 1 mes');
    expect(mockGet.mock.calls.filter(([u]) => /estado-cuenta$/.test(u as string))).toHaveLength(12);
    // Y se dice que hay más de los que trae el Panel.
    expect(todo(raiz)).toMatch(/50.*60|60.*50/);
  });

  it('sin contratos activos: estado vacío', async () => {
    const { raiz } = await montarPagos();
    expect(todo(raiz)).toContain('No hay contratos activos');
  });
});

describe('pagos que no aprobaste', () => {
  it('quién, «mes, valor», el motivo y el estado actual del período (de periodo_cuenta)', async () => {
    datos.lista = {
      RECHAZADO: [
        pago('r1', {
          estado: 'RECHAZADO',
          contrato: otroInquilino('Julián Herrera', 'Apto 202'),
          motivo_rechazo: 'MONTO_NO_COINCIDE',
          periodo_cuenta: conEstado('VENCIDO'),
        }),
        pago('r2', {
          estado: 'RECHAZADO',
          contrato: otroInquilino('Natalia Quintero', 'Casa'),
          motivo_rechazo: 'PAGO_NO_VISIBLE',
          periodo_cuenta: conEstado('PAGADO'),
        }),
        pago('r3', {
          estado: 'RECHAZADO',
          contrato: otroInquilino('Laura Gómez', 'Apto 101'),
          motivo_rechazo: 'OTRO',
          mensaje_rechazo: 'Foto borrosa',
          periodo_cuenta: conEstado('EN_REVISION'),
        }),
        pago('r4', { estado: 'RECHAZADO', contrato: otroInquilino('Pedro Gil'), periodo_cuenta: null }),
      ],
    };
    const { raiz } = await montar(<PagosNoAprobados />);
    expect(mockGet).toHaveBeenCalledWith('/pagos?estado=RECHAZADO');
    const etiquetas = porTestID(raiz, 'fila-rechazado').map(
      (f) => f.props.accessibilityLabel as string,
    );
    expect(etiquetas).toEqual([
      'Julián Herrera. Apto 202. Octubre, $600.000. El monto no coincide. No ha enviado otro',
      'Natalia Quintero. Casa. Octubre, $600.000. No se ve el pago. Ya quedó pagado',
      'Laura Gómez. Apto 101. Octubre, $600.000. Foto borrosa. Envió otro, está en revisión',
      // Un rechazo anterior a los motivos no inventa uno.
      'Pedro Gil. Apto 302. Octubre, $600.000. No ha enviado otro',
    ]);
  });

  it('tocar uno lo abre en solo lectura', async () => {
    const { raiz } = await montar(<PagosNoAprobados />);
    await act(async () => pulsables(raiz, 'fila-rechazado')[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p4' } });
  });

  it('ninguno: estado vacío', async () => {
    datos.lista = {};
    const { raiz } = await montar(<PagosNoAprobados />);
    expect(todo(raiz)).toContain('No hay ninguno');
  });

  it('error al cargar: aviso y «Reintentar»', async () => {
    datos.lista = { RECHAZADO: new ErrorSinConexion() };
    const { raiz } = await montar(<PagosNoAprobados />);
    expect(todo(raiz)).toMatch(/No hay conexión/);
    datos.lista = { RECHAZADO: [pago('p4', { estado: 'RECHAZADO' })] };
    await pulsar(raiz, 'Reintentar');
    expect(porTestID(raiz, 'fila-rechazado')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------------------------

describe('Revisar el pago: qué dice y qué hay que comparar', () => {
  it('el comprobante, «1 de 2» y pasar al siguiente sin decidir (de la cola por revisar)', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(hayTestID(raiz, 'caja-comprobante')).toBe(true);
    expect(textosDe(raiz)).toContain('1 de 2');
    expect(llamadasA('/pagos?estado=PENDIENTE')).toBe(1);
    await pulsar(raiz, 'Dejar este y ver el siguiente');
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p2' } });
  });

  it('con un solo comprobante por revisar no hay siguiente ni «1 de 1»', async () => {
    datos.lista = { PENDIENTE: [pago('p1')] };
    const { raiz } = await montar(<DetallePago />);
    expect(hayBoton(raiz, 'Dejar este y ver el siguiente')).toBe(false);
    expect(todo(raiz)).not.toContain('1 de 1');
  });

  it('quién, unidad, teléfono, mes y la referencia que debe aparecer en el comprobante', async () => {
    datos.pago = pago('p1', { referencia: 'REF-7K3QX-M9R2P' });
    const { raiz } = await montar(<DetallePago />);
    const t = todo(raiz);
    expect(mockGet).toHaveBeenCalledWith('/pagos/p1');
    expect(t).toContain('Camilo Pardo dice que pagó octubre, Apto 302');
    expect(textosEn(raiz, 'datos-pago')).toEqual(
      expect.arrayContaining(['Teléfono', '3001234567', 'Apto 302, Calle 45 # 12-30']),
    );
    expect(textosEn(raiz, 'datos-pago')).toEqual(
      expect.arrayContaining(['Referencia', 'REF-7K3QX-M9R2P', 'Debe aparecer en el comprobante.']),
    );
  });

  it('lo reportado (valor y fecha) y lo que falta del mes (el saldo del período)', async () => {
    datos.pago = pago('p1', { monto_centavos: 50_000_000 });
    const { raiz } = await montar(<DetallePago />);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['¿Te llegaron?', '$500.000']));
    expect(textosEn(raiz, 'datos-pago')).toEqual(
      expect.arrayContaining(['Dice que pagó el', '6 de octubre de 2026']),
    );
    // Lo esperado es el saldo: 1.000.000 - 400.000.
    expect(textosEn(raiz, 'falta-del-mes')).toEqual(['Lo que falta de octubre', '$600.000']);
  });

  const aviso = (raiz: Raiz) => textosEn(raiz, 'aviso-valor').join(' | ');

  it('igual al saldo: el valor es el correcto', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(aviso(raiz)).toContain('El valor es el correcto');
  });

  it('menos que el saldo: cuánto falta y que el mes queda pagado en parte', async () => {
    datos.pago = pago('p1', { monto_centavos: 40_000_000 });
    const { raiz } = await montar(<DetallePago />);
    expect(aviso(raiz)).toContain('Faltan $200.000');
    expect(aviso(raiz)).toContain('Si lo apruebas, octubre queda pagado en parte.');
  });

  it('más que el saldo: cuánto sobra', async () => {
    datos.pago = pago('p1', { monto_centavos: 90_000_000 });
    const { raiz } = await montar(<DetallePago />);
    expect(aviso(raiz)).toContain('Son $300.000 de más');
  });

  it('periodo_cuenta null: no sabe cuánto falta, ningún esperado inventado, y aprobar sigue siendo posible', async () => {
    datos.pago = pago('p1', { periodo_cuenta: null });
    const { raiz } = await montar(<DetallePago />);
    expect(aviso(raiz)).toContain('No sabemos cuánto falta de este mes');
    expect(hayTestID(raiz, 'falta-del-mes')).toBe(false);
    expect(todo(raiz)).not.toMatch(/Faltan|de más|es el correcto/);
    expect(hayAprobar(raiz)).toBe(true);
    // La hoja tampoco promete cómo queda el mes.
    await abrirHojaAprobar(raiz);
    expect(todo(raiz)).toContain('Camilo recibe su recibo de octubre por $600.000.');
    expect(todo(raiz)).not.toMatch(/queda con/);
  });

  it('siempre recuerda mirar el banco; la lectura IA no se usa aquí', async () => {
    for (const monto of [40_000_000, 60_000_000, 90_000_000]) {
      datos.pago = pago('p1', { monto_centavos: monto });
      const { raiz } = await montar(<DetallePago />);
      expect(aviso(raiz)).toContain('mira en tu banco que la plata sí llegó.');
    }
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockGet.mock.calls.some(([u]) => String(u).includes('leer-comprobante'))).toBe(false);
  });

  it('PENDIENTE: «Sí, ya me llegó» y «No me ha llegado», que abre la hoja con los motivos', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(hayAprobar(raiz)).toBe(true);
    expect(hayRechazar(raiz)).toBe(true);
    expect(todo(raiz)).not.toContain(PREGUNTA_RECHAZO);
    await abrirFormulario(raiz);
    expect(todo(raiz)).toContain(PREGUNTA_RECHAZO);
    expect(hayBoton(raiz, 'Enviar respuesta')).toBe(true);
    await pulsar(raiz, 'Cancelar');
    expect(todo(raiz)).not.toContain(PREGUNTA_RECHAZO);
  });

  it('404: «Pago no encontrado»', async () => {
    datos.pago = new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' });
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('Pago no encontrado');
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  it('sin conexión: aviso y «Reintentar»', async () => {
    datos.pago = new ErrorSinConexion();
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toMatch(/No hay conexión/);
    datos.pago = pago('p1');
    await pulsar(raiz, 'Reintentar');
    expect(todo(raiz)).toContain('Camilo Pardo');
  });
});

describe('Revisar el pago: el comprobante (URL siempre fresca)', () => {
  const imagenes = (raiz: Raiz) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Comprobante del pago' && n.props.source,
    );

  it('IMAGEN: a la vista, en memoria (sin caché en disco)', async () => {
    const { raiz } = await montar(<DetallePago />);
    const i = imagenes(raiz)[0];
    expect(i.props.source.uri).toContain('SECRETO1');
    expect(i.props.cachePolicy).toBe('memory');
    expect(i.props.source.cacheKey).toBeUndefined();
  });

  it('«Ver grande» vuelve a pedir el pago y abre la imagen con la URL NUEVA', async () => {
    const { raiz } = await montar(<DetallePago />);
    const antes = llamadasA('/pagos/p1');
    datos.pago = pago('p1', { comprobante_url: 'https://b.test/s/comp.png?token=SECRETO2' });
    await pulsar(raiz, 'Ver grande');
    expect(llamadasA('/pagos/p1')).toBeGreaterThan(antes);
    const urls = imagenes(raiz).map((n) => n.props.source.uri as string);
    expect(urls.some((u) => u.includes('SECRETO2'))).toBe(true);
    expect(hayBoton(raiz, 'Cerrar')).toBe(true);
    await pulsar(raiz, 'Cerrar');
    expect(hayBoton(raiz, 'Cerrar')).toBe(false);
  });

  it('desde la imagen grande se puede descargar, con la URL fresca', async () => {
    const { raiz } = await montar(<DetallePago />);
    await pulsar(raiz, 'Ver grande');
    datos.pago = pago('p1', { comprobante_url: 'https://b.test/s/comp.png?token=SECRETO5' });
    await pulsar(raiz, 'Descargar');
    expect(mockDescargar.mock.calls[0][0]).toContain('SECRETO5');
    expect(mockCompartir).toHaveBeenCalledTimes(1);
  });

  it('PDF: «Abrir PDF» pide el pago otra vez, descarga con la URL fresca y comparte', async () => {
    datos.pago = pago('p1', {
      comprobante_tipo: 'PDF',
      comprobante_url: 'https://b.test/s/comp.pdf?token=VIEJA',
    });
    const { raiz } = await montar(<DetallePago />);
    expect(imagenes(raiz)).toHaveLength(0);
    const antes = llamadasA('/pagos/p1');
    datos.pago = pago('p1', {
      comprobante_tipo: 'PDF',
      comprobante_url: 'https://b.test/s/comp.pdf?token=NUEVA',
    });
    await pulsar(raiz, 'Abrir PDF');
    expect(llamadasA('/pagos/p1')).toBeGreaterThan(antes);
    expect(mockDescargar).toHaveBeenCalledTimes(1);
    expect(mockDescargar.mock.calls[0][0]).toContain('NUEVA');
    expect(mockCompartir).toHaveBeenCalledWith(
      'file:///cache/c',
      expect.objectContaining({ dialogTitle: 'Compartir comprobante', mimeType: 'application/pdf' }),
    );
  });

  it('tipo desconocido (null) pero con URL: se abre como archivo, sin suponer el tipo', async () => {
    datos.pago = pago('p1', { comprobante_tipo: null });
    const { raiz } = await montar(<DetallePago />);
    expect(imagenes(raiz)).toHaveLength(0);
    await pulsar(raiz, 'Abrir PDF');
    expect(mockDescargar).toHaveBeenCalledTimes(1);
    expect(mockCompartir).toHaveBeenCalledWith(
      'file:///cache/c',
      expect.objectContaining({ mimeType: '*/*' }),
    );
  });

  it('sin URL: «Comprobante no disponible» y la pantalla sigue funcionando', async () => {
    datos.pago = pago('p1', { comprobante_url: null, comprobante_tipo: 'IMAGEN' });
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('Comprobante no disponible');
    expect(hayBoton(raiz, 'Abrir PDF')).toBe(false);
    expect(hayBoton(raiz, 'Ver grande')).toBe(false);
    expect(hayAprobar(raiz)).toBe(true);
  });

  it('si la descarga falla: mensaje en español sin la URL', async () => {
    datos.pago = pago('p1', {
      comprobante_tipo: 'PDF',
      comprobante_url: 'https://b.test/s/c.pdf?token=SECRETO3',
    });
    mockDescargar.mockRejectedValue(new Error('https://b.test/s/c.pdf?token=SECRETO3 falló'));
    const { raiz } = await montar(<DetallePago />);
    await pulsar(raiz, 'Abrir PDF');
    expect(todo(raiz)).toContain('No pudimos abrir el comprobante. Inténtalo de nuevo.');
    expect(todo(raiz)).not.toContain('SECRETO3');
  });
});

describe('aprobar un pago: siempre con la hoja de confirmación', () => {
  it('«Sí, ya me llegó» no aprueba: abre la hoja con el resumen y «Sí, aprobar»', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirHojaAprobar(raiz);
    expect(todo(raiz)).toContain('¿Aprobar el pago?');
    expect(todo(raiz)).toContain('Camilo recibe su recibo por $600.000.');
    expect(hayBoton(raiz, 'Sí, aprobar')).toBe(true);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(alerta).not.toHaveBeenCalled();
  });

  it('«Cancelar» cierra la hoja sin enviar nada', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirHojaAprobar(raiz);
    await pulsar(raiz, 'Cancelar');
    expect(hayBoton(raiz, 'Sí, aprobar')).toBe(false);
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('el efecto esperado se dice antes de aprobar (pagado / parcial)', async () => {
    let { raiz } = await montar(<DetallePago />);
    await abrirHojaAprobar(raiz);
    expect(todo(raiz)).toContain('Apto 302 queda con octubre pagado y');
    datos.pago = pago('p1', { monto_centavos: 40_000_000 });
    ({ raiz } = await montar(<DetallePago />));
    await abrirHojaAprobar(raiz);
    expect(todo(raiz)).toContain('Apto 302 queda con octubre pagado en parte y');
  });

  it('«Sí, aprobar»: PATCH sin cuerpo, vuelve a pedir el pago y dice «Quedó pagado» si el servidor dice PAGADO', async () => {
    mockPatch.mockResolvedValue(aprobado('PAGADO'));
    const { raiz } = await montar(<DetallePago />);
    const antes = llamadasA('/pagos/p1');
    datos.pago = aprobado('PAGADO');
    await aprobarConfirmando(raiz);
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/aprobar');
    expect(vibrarExito).toHaveBeenCalledTimes(1);
    expect(vibrarAdvertencia).not.toHaveBeenCalled();
    expect(llamadasA('/pagos/p1')).toBeGreaterThan(antes);
    expect(hayResultado(raiz)).toBe(true);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Quedó pagado', 'Camilo ya tiene su recibo de octubre por $600.000.']),
    );
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
  });

  it('dice que es un abono si el servidor dice que el período quedó PARCIAL', async () => {
    mockPatch.mockResolvedValue(aprobado('PARCIAL'));
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado('PARCIAL');
    await aprobarConfirmando(raiz);
    expect(textosDe(raiz)).toContain('Octubre tiene un abono');
    expect(textosDe(raiz)).not.toContain('Quedó pagado');
  });

  it('«Ver el recibo» abre el de ese pago (lo que trae el recibo se prueba en reciboArrendador)', async () => {
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado('PAGADO');
    await aprobarConfirmando(raiz);
    await pulsar(raiz, 'Ver el recibo');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]/recibo', params: { id: 'p1' } });
  });

  it('quedan pendientes: «Revisar el siguiente», con quién y qué mes', async () => {
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado();
    datos.lista = { PENDIENTE: [pago('p2', { contrato: otroInquilino('Laura Gómez') })] };
    await aprobarConfirmando(raiz);
    await esperar();
    expect(todo(raiz)).toContain('Laura, octubre');
    await pulsar(raiz, 'Revisar el siguiente');
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p2' } });
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  it('no quedan pendientes: «Volver a Pagos»', async () => {
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado();
    datos.lista = { PENDIENTE: [] };
    await aprobarConfirmando(raiz);
    await esperar();
    expect(hayBoton(raiz, 'Revisar el siguiente')).toBe(false);
    await pulsar(raiz, 'Volver a Pagos');
    expect(mockBack).toHaveBeenCalled();
  });

  it('doble toque en «Sí, aprobar»: una sola llamada, y mientras envía dice «Aprobando…»', async () => {
    mockPatch.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<DetallePago />);
    await abrirHojaAprobar(raiz);
    await act(async () => {
      botonDe(raiz, 'Sí, aprobar').props.onPress();
      botonDe(raiz, 'Sí, aprobar').props.onPress();
    });
    await esperar();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('Aprobando…');
    expect(
      raiz.root.findAll(
        (n) =>
          n.props.accessibilityRole === 'button' &&
          n.props.accessibilityLabel === 'Aprobando…' &&
          n.props.accessibilityState?.disabled === true,
      ).length,
    ).toBeGreaterThan(0);
  });

  it('mientras se envía, «No me ha llegado» no se puede usar', async () => {
    mockPatch.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<DetallePago />);
    await aprobarConfirmando(raiz);
    expect(estadoDe(raiz, 'rechazar-con-motivo')).toMatchObject({ disabled: true });
    await abrirFormulario(raiz);
    expect(todo(raiz)).not.toContain(PREGUNTA_RECHAZO);
  });

  it('409 PAGO_YA_PROCESADO: «Este pago ya fue procesado.», refresca y se ve cómo quedó', async () => {
    mockPatch.mockRejectedValueOnce(
      new ErrorApi({ status: 409, codigo: 'PAGO_YA_PROCESADO', mensaje: 'x' }),
    );
    const { raiz } = await montar(<DetallePago />);
    const antes = llamadasA('/pagos/p1');
    datos.pago = pago('p1', { estado: 'RECHAZADO', motivo_rechazo: 'PAGO_NO_VISIBLE' });
    await aprobarConfirmando(raiz);
    expect(todo(raiz)).toContain('Este pago ya fue procesado.');
    expect(llamadasA('/pagos/p1')).toBeGreaterThan(antes);
    expect(hayAprobar(raiz)).toBe(false);
    expect(todo(raiz)).toContain('No se ve el pago');
  });

  it('409 PERIODO_YA_PAGADO: el mensaje del servidor en español y «Sí, ya me llegó» vuelve a estar disponible', async () => {
    mockPatch.mockRejectedValueOnce(
      new ErrorApi({ status: 409, codigo: 'PERIODO_YA_PAGADO', mensaje: 'técnico' }),
    );
    const { raiz } = await montar(<DetallePago />);
    await aprobarConfirmando(raiz);
    expect(todo(raiz)).not.toContain('técnico');
    expect(todo(raiz)).toMatch(/pagado/i);
    expect(hayAprobar(raiz)).toBe(true);
    expect(hayBoton(raiz, 'Sí, aprobar')).toBe(false);
  });

  it('sin respuesta, pero el servidor sí lo aplicó: se informa como hecho y no se reenvía', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado('PAGADO');
    await aprobarConfirmando(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz)).toContain('Quedó pagado');
  });

  it('sin respuesta y sigue PENDIENTE: avisa que no se aplicó y se puede reintentar', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<DetallePago />);
    await aprobarConfirmando(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('No se aplicó. Puedes intentarlo de nuevo.');
    expect(hayAprobar(raiz)).toBe(true);
    // Reintentar pasa otra vez por la hoja y envía de nuevo.
    await aprobarConfirmando(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(2);
  });

  it('sin respuesta y sin poder comprobar: ofrece «Verificar» y no deja aprobar de nuevo', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<DetallePago />);
    datos.pago = new ErrorSinConexion();
    await aprobarConfirmando(raiz);
    expect(hayBoton(raiz, 'Verificar')).toBe(true);
    expect(
      raiz.root.findAll(
        (n) =>
          n.props.accessibilityRole === 'button' &&
          String(n.props.accessibilityLabel).startsWith('Sí, ya me llegó') &&
          n.props.accessibilityState?.disabled === true,
      ).length,
    ).toBeGreaterThan(0);
  });
});

describe('contestar que no llegó (siempre con motivo)', () => {
  const rechazar = (raiz: Raiz) => pulsar(raiz, 'Enviar respuesta');

  it('la hoja trae los 4 motivos como radios y el mensaje con contador (tope 200)', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(campoDe(raiz, 'Mensaje para Camilo')).toBeUndefined();
    await abrirFormulario(raiz);
    for (const etiqueta of [
      'El monto no coincide',
      'No se ve el pago',
      'El comprobante no se lee',
      'Otro motivo',
    ]) {
      expect(porEtiqueta(raiz, etiqueta).props.accessibilityRole).toBe('radio');
    }
    expect(campoDe(raiz, 'Mensaje para Camilo')?.props.maxLength).toBe(200);
    expect(todo(raiz)).toContain('0 de 200 letras');
    await escribirEn(raiz, 'Mensaje para Camilo', 'Faltan 50.000');
    expect(todo(raiz)).toContain('13 de 200 letras');
    expect(hayBoton(raiz, 'Enviar respuesta')).toBe(true);
  });

  it('elegir un motivo marca el radio', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    expect(porEtiqueta(raiz, 'No se ve el pago').props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(porEtiqueta(raiz, 'Otro motivo').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('sin motivo: no se envía y se pide elegir uno', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await rechazar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Elige el motivo del rechazo.');
  });

  it('«Otro motivo» exige mensaje (también si solo son espacios)', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'Otro motivo');
    await rechazar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Escribe un mensaje que explique el rechazo.');
    await escribirEn(raiz, 'Mensaje para Camilo', '   ');
    await rechazar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('«Cancelar» cierra la hoja y no envía nada', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    await pulsar(raiz, 'Cancelar');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(alerta).not.toHaveBeenCalled();
  });

  it('con un motivo de la lista y sin mensaje: envía solo el motivo; dice que le contestó y cómo queda el mes', async () => {
    mockPatch.mockResolvedValue(rechazado('VENCIDO'));
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    datos.pago = rechazado('VENCIDO');
    await rechazar(raiz);
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/rechazar', { motivo: 'PAGO_NO_VISIBLE' });
    expect(vibrarAdvertencia).toHaveBeenCalledTimes(1);
    expect(vibrarExito).not.toHaveBeenCalled();
    expect(hayResultado(raiz)).toBe(true);
    expect(todo(raiz)).toContain('Le contestaste a Camilo');
    expect(todo(raiz)).toContain('El mes vuelve a quedar vencido.');
    expect(todo(raiz)).toContain('Camilo verá por qué y podrá enviar otro comprobante.');
    expect(hayBoton(raiz, 'Ver el recibo')).toBe(false);
    await pulsar(raiz, 'Volver a Pagos');
    expect(mockBack).toHaveBeenCalled();
  });

  it('si el mes vuelve a quedar por pagar, lo dice', async () => {
    mockPatch.mockResolvedValue(rechazado('PENDIENTE'));
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    datos.pago = rechazado('PENDIENTE');
    await rechazar(raiz);
    expect(todo(raiz)).toContain('El mes vuelve a quedar por pagar.');
  });

  it('con mensaje: se recorta y se envía junto al motivo', async () => {
    mockPatch.mockResolvedValue(rechazado());
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'El monto no coincide');
    await escribirEn(raiz, 'Mensaje para Camilo', '  Faltan 50.000  ');
    await rechazar(raiz);
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/rechazar', {
      motivo: 'MONTO_NO_COINCIDE',
      mensaje: 'Faltan 50.000',
    });
  });

  it('«Otro motivo» con mensaje: se envía motivo OTRO y el mensaje', async () => {
    mockPatch.mockResolvedValue(rechazado());
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'Otro motivo');
    await escribirEn(raiz, 'Mensaje para Camilo', 'La foto está borrosa');
    await rechazar(raiz);
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/rechazar', {
      motivo: 'OTRO',
      mensaje: 'La foto está borrosa',
    });
  });

  it('doble toque en «Enviar respuesta»: una sola llamada', async () => {
    mockPatch.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    await act(async () => {
      botonDe(raiz, 'Enviar respuesta').props.onPress();
      botonDe(raiz, 'Enviar respuesta').props.onPress();
    });
    await esperar();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('Enviando…');
  });

  it('sin respuesta, el servidor lo aplicó: se informa como hecho', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    datos.pago = rechazado('VENCIDO');
    await rechazar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('Le contestaste a Camilo');
  });

  it('409 PAGO_YA_PROCESADO: explica y refresca', async () => {
    mockPatch.mockRejectedValueOnce(
      new ErrorApi({ status: 409, codigo: 'PAGO_YA_PROCESADO', mensaje: 'x' }),
    );
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    datos.pago = pago('p1', { estado: 'APROBADO', periodo_cuenta: conEstado('PAGADO') });
    await rechazar(raiz);
    expect(todo(raiz)).toContain('Este pago ya fue procesado.');
    expect(hayRechazar(raiz)).toBe(false);
  });

  it.each([
    ['MOTIVO_REQUERIDO', 'Elige el motivo del rechazo.'],
    ['MENSAJE_REQUERIDO', 'Escribe un mensaje que explique el rechazo.'],
  ])('400 %s del servidor: mensaje en español', async (codigo, texto) => {
    mockPatch.mockRejectedValueOnce(new ErrorApi({ status: 400, codigo, mensaje: 'técnico' }));
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    await rechazar(raiz);
    expect(todo(raiz)).toContain(texto);
    expect(todo(raiz)).not.toContain('técnico');
  });
});

describe('pago ya procesado: solo lectura, dice cómo quedó y no deja decidir', () => {
  it('APROBADO: cómo quedó el mes, su recibo y sin acciones', async () => {
    datos.pago = aprobado('PAGADO');
    const { raiz } = await montar(<DetallePago />);
    await esperar();
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Pago aprobado', '$600.000', 'Octubre quedó pagado']),
    );
    expect(hayTestID(raiz, 'falta-del-mes')).toBe(false);
    await pulsar(raiz, 'Ver el recibo');
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]/recibo', params: { id: 'p1' } });
  });

  it('APROBADO con el período en PARCIAL: es un abono', async () => {
    datos.pago = aprobado('PARCIAL');
    const { raiz } = await montar(<DetallePago />);
    expect(textosDe(raiz)).toContain('Octubre tiene un abono');
  });

  it('REEMPLAZADO: sin acciones ni recibo', async () => {
    datos.pago = pago('p1', { estado: 'REEMPLAZADO' });
    const { raiz } = await montar(<DetallePago />);
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
    expect(hayBoton(raiz, 'Ver el recibo')).toBe(false);
    expect(todo(raiz)).toContain('Lo reemplazó otro comprobante');
    expect(hayTestID(raiz, 'falta-del-mes')).toBe(false);
  });

  it('RECHAZADO con motivo y mensaje: los muestra y no ofrece recibo', async () => {
    datos.pago = pago('p1', {
      estado: 'RECHAZADO',
      motivo_rechazo: 'COMPROBANTE_ILEGIBLE',
      mensaje_rechazo: 'No se lee el valor',
    });
    const { raiz } = await montar(<DetallePago />);
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
    expect(todo(raiz)).toContain('No aprobaste este pago');
    expect(hayBoton(raiz, 'Ver el recibo')).toBe(false);
    expect(todo(raiz)).toContain('El comprobante no se lee');
    expect(todo(raiz)).toContain('No se lee el valor');
  });

  it('RECHAZADO con motivo OTRO: solo el mensaje', async () => {
    datos.pago = pago('p1', {
      estado: 'RECHAZADO',
      motivo_rechazo: 'OTRO',
      mensaje_rechazo: 'Foto borrosa',
    });
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('Foto borrosa');
    expect(todo(raiz)).not.toContain('Otro motivo');
  });

  it('RECHAZADO sin motivo (anterior a B0.6-A1): no inventa uno', async () => {
    datos.pago = pago('p1', { estado: 'RECHAZADO' });
    const { raiz } = await montar(<DetallePago />);
    const t = todo(raiz);
    expect(t).not.toMatch(/El monto no coincide|No se ve el pago|no se lee/);
    expect(hayTestID(raiz, 'motivo-rechazo')).toBe(false);
  });

  it('la referencia también se ve en un pago ya resuelto (solo informativa)', async () => {
    datos.pago = aprobado('PAGADO', { referencia: 'REF-7K3QX-M9R2P' });
    const { raiz } = await montar(<DetallePago />);
    expect(textosEn(raiz, 'datos-pago')).toEqual(
      expect.arrayContaining(['Referencia', 'REF-7K3QX-M9R2P']),
    );
    expect(hayAprobar(raiz)).toBe(false);
  });
});
