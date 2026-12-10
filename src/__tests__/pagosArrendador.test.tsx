// Pagos del arrendador, rediseño v5 (RD5-1): la pestaña Pagos (Por revisar · Por inquilino · Rechazados) y
// «Revisar comprobante» (mesa, panel reportado/esperado, hoja de aprobar, sello, recibo y rechazo con
// motivo). La lógica no cambia: mismas mutaciones, recuperación tras «sin respuesta», 409, URL firmada
// siempre fresca y pagos ya procesados en solo lectura.
import { Alert, Text } from 'react-native';
import { act } from 'react-test-renderer';

import PagosArrendador from '../../app/(arrendador)/(pestanas)/pagos-arrendador';
import DetallePago from '../../app/(arrendador)/pago/[id]';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type { PagoRespuesta } from '../api/pagos';
import { Sello } from '../componentes/v5/Sello';
import { crearToken } from '../pruebas/crearToken';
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
// Con «quitar animaciones» el sello y las ventanas no se mueven (los gestos siguen igual).
jest.mock('../componentes/v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../componentes/v5/usePreferenciaMovimiento', () => ({
  usePreferenciaMovimiento: () => true,
}));
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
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

const RECIBO = {
  numero: 123,
  etiqueta: 'R-000123',
  emitido_en: '2026-10-06T16:00:00.000Z',
  url_firmada: 'https://b.test/s/recibo.pdf?token=RECIBO1',
  hash_sha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  url_verificacion: 'https://b.test/verificar/recibo/ABC',
};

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
  recibo: unknown;
  contratos: unknown;
  cuentas: Record<string, unknown>;
} = { lista: {}, pago: pago('p1'), recibo: RECIBO, contratos: [], cuentas: {} };

function responder(url: string): Promise<unknown> {
  const m = /^\/pagos\?estado=(\w+)$/.exec(url);
  const c = /^\/contratos\/([\w-]+)\/estado-cuenta$/.exec(url);
  let valor: unknown;
  if (m) valor = datos.lista[m[1]] ?? [];
  else if (url === '/pagos/p1') valor = datos.pago;
  else if (url === '/pagos/p1/recibo') valor = datos.recibo;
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
const hayAprobar = (raiz: Raiz) => hayBoton(raiz, 'Aprobar pago');
const hayRechazar = (raiz: Raiz) => hayTestID(raiz, 'rechazar-con-motivo');
const estadoDe = (raiz: Raiz, testID: string) => porTestID(raiz, testID)[0].props.accessibilityState;
const abrirHojaAprobar = async (raiz: Raiz) => {
  await pulsar(raiz, 'Aprobar pago');
};
/** «Aprobar pago» → hoja de confirmación → «Sí, aprobar». */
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
const sello = (raiz: Raiz) => porTestID(raiz, 'sello');
const etiquetaSello = (raiz: Raiz) => sello(raiz)[0]?.props.accessibilityLabel as string | undefined;
let alerta: jest.SpyInstance;

beforeEach(() => {
  jest.restoreAllMocks();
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
  datos.recibo = RECIBO;
  datos.contratos = [];
  datos.cuentas = {};
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

// ---------------------------------------------------------------------------------------------

describe('pestaña Pagos: segmento y Por revisar', () => {
  it('título «Pagos» y tres segmentos: Por revisar · N, Por inquilino y Rechazados (sin Aprobados)', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    expect(mockGet).toHaveBeenCalledWith('/pagos?estado=PENDIENTE');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Pagos', 'Por revisar · 2', 'Por inquilino', 'Rechazados']),
    );
    expect(porEtiqueta(raiz, 'Por revisar, 2').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(todo(raiz)).not.toContain('Aprobados');
    expect(todo(raiz)).not.toContain('Reemplazados');
  });

  it('cada fila: número 01/02, nombre, «mes · unidad», monto y «llegó el D mmm»; toda la fila es tocable', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    const t = todo(raiz);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['01', '02', 'Camilo Pardo', 'Laura Gómez']));
    expect(t).toContain('Octubre de 2026 · Apto 302');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['$ 600.000', '$ 1.000.000']));
    expect(t).toContain('llegó el 6 oct');
    const filas = porTestID(raiz, 'fila-pago');
    expect(filas).toHaveLength(2);
    expect(filas[0].props.accessibilityLabel).toContain('Camilo Pardo');
    expect(pulsables(raiz, 'fila-pago')).toHaveLength(2); // toda la fila es el control
    // Sin el saldo esperado en la lista: eso se ve al revisar.
    expect(t).not.toMatch(/esperado/i);
  });

  it('el objeto de la fila: la miniatura del comprobante si es imagen (sin caché en disco) o el icono de documento si es PDF', async () => {
    datos.lista = {
      PENDIENTE: [
        pago('p1', { contrato: otroInquilino('Camilo Pardo') }),
        pago('p2', {
          contrato: otroInquilino('Laura Gómez'),
          comprobante_tipo: 'PDF',
          comprobante_url: 'https://b.test/s/c.pdf?token=PDF1',
        }),
      ],
    };
    const { raiz } = await montar(<PagosArrendador />);
    const imagenes = raiz.root.findAll((n) => n.props.source?.uri?.includes('SECRETO1'));
    expect(imagenes.length).toBeGreaterThan(0);
    expect(imagenes[0].props.cachePolicy).toBe('memory');
    expect(raiz.root.findAll((n) => n.props.source?.uri?.includes('PDF1'))).toHaveLength(0);
  });

  it('el orden es el del servidor', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    const t = textosDe(raiz);
    expect(t.indexOf('Camilo Pardo')).toBeLessThan(t.indexOf('Laura Gómez'));
  });

  it('tocar una fila abre «Revisar comprobante»', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await act(async () => pulsables(raiz, 'fila-pago')[1].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p2' } });
  });

  it('sin comprobantes: estado vacío con una frase concreta', async () => {
    datos.lista = {};
    const { raiz } = await montar(<PagosArrendador />);
    expect(todo(raiz)).toContain('No hay comprobantes por revisar');
    expect(todo(raiz)).toContain('Por revisar · 0');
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

  it('cambiar de segmento no vuelve a pedir lo que ya cargó', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Rechazados');
    const antes = mockGet.mock.calls.length;
    await elegir(raiz, 'Por revisar, 2');
    expect(todo(raiz)).toContain('Camilo Pardo');
    expect(mockGet.mock.calls.length).toBe(antes);
  });
});

describe('pestaña Pagos: Por inquilino', () => {
  const preparar = () => {
    datos.contratos = [
      contratoLista('c1', 'Camilo Pardo', 'Apto 302'),
      contratoLista('c2', 'Laura Gómez', 'Apto 101'),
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
    };
  };

  it('contratos activos con el estado en texto (vencidos aparte) y las últimas ventanas, con las iniciales de los meses encima', async () => {
    preparar();
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Por inquilino');
    await esperar();
    const t = textosDe(raiz);
    expect(t).toEqual(expect.arrayContaining(['Camilo Pardo', 'Laura Gómez']));
    expect(t).not.toContain('Ex Inquilino');
    expect(t).toContain('Debe 2 meses');
    expect(t).toContain('Octubre en revisión');
    expect(mockGet).toHaveBeenCalledWith('/contratos/c1/estado-cuenta');
    expect(mockGet).toHaveBeenCalledWith('/contratos/c2/estado-cuenta');
    expect(mockGet).not.toHaveBeenCalledWith('/contratos/c3/estado-cuenta');
    // Iniciales de los meses (J A S O) alineadas con las ventanas de cada fila.
    expect(porTestID(raiz, 'meses-cabecera')[0].props.accessibilityElementsHidden).toBe(true);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['J', 'A', 'S', 'O']));
    const filas = porTestID(raiz, 'fila-inquilino');
    expect(filas).toHaveLength(2);
    expect(filas[0].props.accessibilityLabel).toContain('Camilo Pardo');
    expect(filas[0].props.accessibilityLabel).toContain('Debe 2 meses');
  });

  it('tocar la fila abre el cuaderno de pagos del contrato', async () => {
    preparar();
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Por inquilino');
    await esperar();
    await act(async () => pulsables(raiz, 'fila-inquilino')[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
  });

  it('más de 12 contratos: pide el estado de cuenta de 12 y dice «y N más» con enlace a Contratos', async () => {
    datos.contratos = Array.from({ length: 14 }, (_, i) =>
      contratoLista(`k${i + 1}`, `Inquilino ${i + 1}`, `Apto ${i + 1}`),
    );
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Por inquilino');
    await esperar();
    const pedidas = mockGet.mock.calls.filter(([u]) => /estado-cuenta$/.test(u as string));
    expect(pedidas).toHaveLength(12);
    expect(porTestID(raiz, 'fila-inquilino')).toHaveLength(12);
    expect(todo(raiz)).toContain('y 2 más');
    await pulsar(raiz, 'y 2 más · Ver en Contratos');
    expect(mockPush).toHaveBeenCalledWith('/contratos-arrendador');
  });

  it('sin contratos activos: estado vacío', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Por inquilino');
    await esperar();
    expect(todo(raiz)).toContain('No hay contratos activos');
  });
});

describe('pestaña Pagos: Rechazados', () => {
  it('quién y unidad, «mes · monto», «Motivo: …» y el estado actual del período (de periodo_cuenta)', async () => {
    datos.lista = {
      PENDIENTE: [],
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
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Rechazados');
    await esperar();
    expect(mockGet).toHaveBeenCalledWith('/pagos?estado=RECHAZADO');
    const t = todo(raiz);
    expect(t).toContain('Julián Herrera · Apto 202');
    expect(t).toContain('Octubre de 2026 · $ 600.000');
    expect(t).toContain('Motivo: El monto no coincide');
    expect(t).toContain('Motivo: No se ve el pago');
    expect(t).toContain('Motivo: Foto borrosa');
    expect(t.match(/No ha enviado otro/g)).toHaveLength(2); // VENCIDO y sin periodo_cuenta
    expect(t).toContain('Ya quedó pagado');
    expect(t).toContain('Envió otro, está en revisión');
    // Un rechazo anterior a los motivos no inventa uno.
    const sinMotivo = porTestID(raiz, 'fila-rechazado')[3];
    expect(JSON.stringify(sinMotivo.props.accessibilityLabel)).not.toContain('Motivo');
  });

  it('tocar un rechazado lo abre en solo lectura', async () => {
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Rechazados');
    await esperar();
    await act(async () => pulsables(raiz, 'fila-rechazado')[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p4' } });
  });

  it('sin rechazados: estado vacío', async () => {
    datos.lista = { PENDIENTE: [] };
    const { raiz } = await montar(<PagosArrendador />);
    await elegir(raiz, 'Rechazados');
    await esperar();
    expect(todo(raiz)).toContain('No hay pagos rechazados');
  });
});

// ---------------------------------------------------------------------------------------------

describe('Revisar comprobante: mesa y panel', () => {
  it('la mesa con el comprobante arriba y «Comprobante 1 de 2 · Siguiente» (de la cola por revisar)', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(hayTestID(raiz, 'mesa-captura')).toBe(true);
    expect(textosDe(raiz)).toContain('Comprobante 1 de 2');
    expect(llamadasA('/pagos?estado=PENDIENTE')).toBe(1);
    await pulsar(raiz, 'Siguiente');
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p2' } });
  });

  it('con un solo comprobante por revisar no hay «Siguiente»', async () => {
    datos.lista = { PENDIENTE: [pago('p1')] };
    const { raiz } = await montar(<DetallePago />);
    expect(hayBoton(raiz, 'Siguiente')).toBe(false);
  });

  it('quién, unidad, teléfono, mes y la referencia que debe aparecer en el comprobante', async () => {
    datos.pago = pago('p1', { referencia: 'REF-7K3QX-M9R2P' });
    const { raiz } = await montar(<DetallePago />);
    const t = todo(raiz);
    expect(mockGet).toHaveBeenCalledWith('/pagos/p1');
    expect(t).toContain('Camilo Pardo');
    expect(t).toContain('Teléfono 3001234567');
    expect(t).toContain('Apto 302 · Calle 45 # 12-30');
    expect(t).toContain('Octubre de 2026');
    expect(t).toContain('Referencia: REF-7K3QX-M9R2P');
    expect(t).toContain('Debe aparecer en el comprobante.');
  });

  it('dos columnas: Reportado (monto y fecha) y Esperado (el saldo del período)', async () => {
    const { raiz } = await montar(<DetallePago />);
    const panel = porTestID(raiz, 'panel-comparacion')[0];
    const t = panel
      .findAllByType(Text)
      .map((n) => (Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children));
    expect(t).toEqual(expect.arrayContaining(['Reportado', 'Esperado', '$ 600.000', '06/10/2026']));
    expect(t.filter((x) => x === '$ 600.000')).toHaveLength(2); // reportado = esperado (1.000.000 - 400.000)
  });

  it('igual al saldo: «El valor coincide…»', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('El valor coincide con lo que falta del mes.');
  });

  it('menos que el saldo: cuánto falta y que el mes queda pagado en parte', async () => {
    datos.pago = pago('p1', { monto_centavos: 40_000_000 });
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('Faltan $ 200.000. Si apruebas, el mes queda pagado en parte.');
  });

  it('más que el saldo: cuánto sobra', async () => {
    datos.pago = pago('p1', { monto_centavos: 90_000_000 });
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('$ 300.000 de más.');
  });

  it('periodo_cuenta null: «Sin datos del período», ningún esperado inventado, y aprobar sigue siendo posible', async () => {
    datos.pago = pago('p1', { periodo_cuenta: null });
    const { raiz } = await montar(<DetallePago />);
    const t = todo(raiz);
    expect(t).toContain('Sin datos del período');
    expect(t).not.toContain('Faltan');
    expect(t).not.toContain('de más');
    expect(t).not.toContain('coincide');
    expect(hayAprobar(raiz)).toBe(true);
  });

  it('aviso fijo para mirar el banco; la lectura IA no se usa aquí', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('Mira en tu banco que el dinero llegó antes de aprobar.');
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockGet.mock.calls.some(([u]) => String(u).includes('leer-comprobante'))).toBe(false);
  });

  it('PENDIENTE: «Rechazar» y «Aprobar pago»; rechazar abre la hoja con los motivos', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(hayAprobar(raiz)).toBe(true);
    expect(hayRechazar(raiz)).toBe(true);
    expect(todo(raiz)).not.toContain('¿Por qué lo rechazas?');
    await abrirFormulario(raiz);
    expect(todo(raiz)).toContain('¿Por qué lo rechazas?');
    expect(hayBoton(raiz, 'Rechazar comprobante')).toBe(true);
    await pulsar(raiz, 'Cancelar');
    expect(todo(raiz)).not.toContain('¿Por qué lo rechazas?');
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

describe('Revisar comprobante: el comprobante (URL siempre fresca)', () => {
  const imagenes = (raiz: Raiz) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Comprobante del pago' && n.props.source,
    );

  it('IMAGEN: sobre la mesa, en memoria (sin caché en disco)', async () => {
    const { raiz } = await montar(<DetallePago />);
    const i = imagenes(raiz)[0];
    expect(i.props.source.uri).toContain('SECRETO1');
    expect(i.props.cachePolicy).toBe('memory');
    expect(i.props.source.cacheKey).toBeUndefined();
  });

  it('«Ampliar» vuelve a pedir el pago y abre la imagen con la URL NUEVA', async () => {
    const { raiz } = await montar(<DetallePago />);
    const antes = llamadasA('/pagos/p1');
    datos.pago = pago('p1', { comprobante_url: 'https://b.test/s/comp.png?token=SECRETO2' });
    await pulsar(raiz, 'Ampliar');
    expect(llamadasA('/pagos/p1')).toBeGreaterThan(antes);
    const urls = imagenes(raiz).map((n) => n.props.source.uri as string);
    expect(urls.some((u) => u.includes('SECRETO2'))).toBe(true);
    expect(hayBoton(raiz, 'Cerrar')).toBe(true);
    await pulsar(raiz, 'Cerrar');
    expect(hayBoton(raiz, 'Cerrar')).toBe(false);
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
    expect(hayBoton(raiz, 'Ampliar')).toBe(false);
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
  it('«Aprobar pago» no aprueba: abre la hoja con el resumen y «Sí, aprobar»', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirHojaAprobar(raiz);
    expect(todo(raiz)).toContain('Aprobar $ 600.000 de Camilo Pardo para octubre');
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
    expect(todo(raiz)).toContain('Al aprobar, el período queda Pagado.');
    datos.pago = pago('p1', { monto_centavos: 40_000_000 });
    ({ raiz } = await montar(<DetallePago />));
    await abrirHojaAprobar(raiz);
    expect(todo(raiz)).toContain('Al aprobar, el período queda Parcial.');
  });

  it('«Sí, aprobar»: PATCH sin cuerpo, vuelve a pedir el pago y cae el sello PAGADO si el servidor dice PAGADO', async () => {
    mockPatch.mockResolvedValue(aprobado('PAGADO'));
    const { raiz } = await montar(<DetallePago />);
    const antes = llamadasA('/pagos/p1');
    datos.pago = aprobado('PAGADO');
    await aprobarConfirmando(raiz);
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/aprobar');
    expect(llamadasA('/pagos/p1')).toBeGreaterThan(antes);
    expect(etiquetaSello(raiz)).toMatch(/^Sello: pagado/);
    expect(todo(raiz)).toContain('Octubre quedó pagado');
    expect(raiz.root.findByType(Sello).props.animar).toBe(true);
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
  });

  it('el sello es ABONO si el servidor dice que el período quedó PARCIAL', async () => {
    mockPatch.mockResolvedValue(aprobado('PARCIAL'));
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado('PARCIAL');
    await aprobarConfirmando(raiz);
    expect(etiquetaSello(raiz)).toMatch(/^Sello: abono/);
    expect(todo(raiz)).toContain('Octubre tiene un abono');
  });

  it('el panel se reemplaza por el recibo en papel: número, monto, inquilino y período', async () => {
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado('PAGADO');
    await aprobarConfirmando(raiz);
    await esperar();
    expect(mockGet).toHaveBeenCalledWith('/pagos/p1/recibo');
    const t = todo(raiz);
    expect(hayTestID(raiz, 'papel')).toBe(true);
    expect(t).toContain('R-000123');
    expect(textosDe(raiz)).toContain('$ 600.000');
    expect(t).toContain('Camilo Pardo');
    expect(t).toContain('Octubre de 2026');
    expect(hayTestID(raiz, 'panel-comparacion')).toBe(false);
  });

  it('mientras llega el recibo: «Generando recibo…»', async () => {
    datos.recibo = new Promise(() => undefined);
    mockGet.mockImplementation((url: string) =>
      url === '/pagos/p1/recibo' ? (datos.recibo as Promise<unknown>) : responder(url),
    );
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado();
    await aprobarConfirmando(raiz);
    expect(todo(raiz)).toContain('Generando recibo…');
  });

  it('si el recibo falla: el recibo sin número y «Reintentar»', async () => {
    datos.recibo = new ErrorSinConexion();
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado();
    await aprobarConfirmando(raiz);
    await esperar();
    expect(hayTestID(raiz, 'papel')).toBe(true);
    expect(todo(raiz)).not.toContain('R-000123');
    expect(todo(raiz)).toContain('Camilo Pardo');
    datos.recibo = RECIBO;
    await pulsar(raiz, 'Reintentar');
    expect(todo(raiz)).toContain('R-000123');
  });

  it('quedan pendientes: «Siguiente: Laura · octubre» y «Volver a pagos»', async () => {
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado();
    datos.lista = { PENDIENTE: [pago('p2', { contrato: otroInquilino('Laura Gómez') })] };
    await aprobarConfirmando(raiz);
    await esperar();
    await pulsar(raiz, 'Siguiente: Laura · octubre');
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'p2' } });
    await pulsar(raiz, 'Volver a pagos');
    expect(mockBack).toHaveBeenCalled();
  });

  it('no quedan pendientes: solo «Volver a pagos»', async () => {
    const { raiz } = await montar(<DetallePago />);
    datos.pago = aprobado();
    datos.lista = { PENDIENTE: [] };
    await aprobarConfirmando(raiz);
    await esperar();
    expect(todo(raiz)).not.toContain('Siguiente:');
    expect(hayBoton(raiz, 'Volver a pagos')).toBe(true);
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

  it('mientras se envía, «Rechazar» no se puede usar', async () => {
    mockPatch.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<DetallePago />);
    await aprobarConfirmando(raiz);
    expect(estadoDe(raiz, 'rechazar-con-motivo')).toMatchObject({ disabled: true });
    await abrirFormulario(raiz);
    expect(todo(raiz)).not.toContain('¿Por qué lo rechazas?');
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

  it('409 PERIODO_YA_PAGADO: el mensaje del servidor en español y «Aprobar pago» vuelve a estar disponible', async () => {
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
    expect(etiquetaSello(raiz)).toMatch(/^Sello: pagado/);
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
          n.props.accessibilityLabel === 'Aprobar pago' &&
          n.props.accessibilityState?.disabled === true,
      ).length,
    ).toBeGreaterThan(0);
  });
});

describe('rechazar un pago (siempre con motivo)', () => {
  const rechazar = (raiz: Raiz) => pulsar(raiz, 'Rechazar comprobante');

  it('la hoja trae los 4 motivos como radios y el mensaje con contador (tope 200)', async () => {
    const { raiz } = await montar(<DetallePago />);
    expect(campoDe(raiz, 'Mensaje')).toBeUndefined();
    await abrirFormulario(raiz);
    for (const etiqueta of [
      'El monto no coincide',
      'No se ve el pago',
      'El comprobante no se lee',
      'Otro',
    ]) {
      expect(porEtiqueta(raiz, etiqueta).props.accessibilityRole).toBe('radio');
    }
    expect(campoDe(raiz, 'Mensaje')?.props.maxLength).toBe(200);
    expect(todo(raiz)).toContain('0 / 200');
    await escribirEn(raiz, 'Mensaje', 'Faltan 50.000');
    expect(todo(raiz)).toContain('13 / 200');
    expect(hayBoton(raiz, 'Rechazar comprobante')).toBe(true);
  });

  it('elegir un motivo marca el radio', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    expect(porEtiqueta(raiz, 'No se ve el pago').props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(porEtiqueta(raiz, 'Otro').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('sin motivo: no se envía y se pide elegir uno', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await rechazar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Elige el motivo del rechazo.');
  });

  it('«Otro» exige mensaje (también si solo son espacios)', async () => {
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'Otro');
    await rechazar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Escribe un mensaje que explique el rechazo.');
    await escribirEn(raiz, 'Mensaje', '   ');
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

  it('con un motivo de la lista y sin mensaje: envía solo el motivo; cae el sello RECHAZADO sobre la mesa y dice cómo queda el mes', async () => {
    mockPatch.mockResolvedValue(rechazado('VENCIDO'));
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    datos.pago = rechazado('VENCIDO');
    await rechazar(raiz);
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/rechazar', { motivo: 'PAGO_NO_VISIBLE' });
    expect(etiquetaSello(raiz)).toMatch(/^Sello: rechazado/);
    const mesa = porTestID(raiz, 'mesa-captura')[0];
    expect(mesa.findAll((n) => typeof n.type === 'string' && n.props.testID === 'sello').length).toBe(1);
    expect(todo(raiz)).toContain('El mes vuelve a quedar vencido.');
    expect(todo(raiz)).toContain('Camilo Pardo verá el motivo del rechazo.');
    await pulsar(raiz, 'Volver a pagos');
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
    await escribirEn(raiz, 'Mensaje', '  Faltan 50.000  ');
    await rechazar(raiz);
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/rechazar', {
      motivo: 'MONTO_NO_COINCIDE',
      mensaje: 'Faltan 50.000',
    });
  });

  it('«Otro» con mensaje: se envía motivo OTRO y el mensaje', async () => {
    mockPatch.mockResolvedValue(rechazado());
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'Otro');
    await escribirEn(raiz, 'Mensaje', 'La foto está borrosa');
    await rechazar(raiz);
    expect(mockPatch).toHaveBeenCalledWith('/pagos/p1/rechazar', {
      motivo: 'OTRO',
      mensaje: 'La foto está borrosa',
    });
  });

  it('doble toque en «Rechazar comprobante»: una sola llamada', async () => {
    mockPatch.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    await act(async () => {
      botonDe(raiz, 'Rechazar comprobante').props.onPress();
      botonDe(raiz, 'Rechazar comprobante').props.onPress();
    });
    await esperar();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('Rechazando…');
  });

  it('sin respuesta, el servidor lo aplicó: se informa como hecho', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<DetallePago />);
    await abrirFormulario(raiz);
    await elegir(raiz, 'No se ve el pago');
    datos.pago = rechazado('VENCIDO');
    await rechazar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(etiquetaSello(raiz)).toMatch(/^Sello: rechazado/);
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

describe('pago ya procesado: solo lectura, con su sello y sin botones', () => {
  it('APROBADO: sello según el período, recibo en papel y sin acciones', async () => {
    datos.pago = aprobado('PAGADO');
    const { raiz } = await montar(<DetallePago />);
    await esperar();
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
    expect(etiquetaSello(raiz)).toMatch(/^Sello: pagado/);
    expect(raiz.root.findByType(Sello).props.animar).toBeFalsy(); // no cae otra vez al reabrirlo
    expect(todo(raiz)).toContain('R-000123');
    expect(todo(raiz)).not.toContain('Esperado');
  });

  it('APROBADO con el período en PARCIAL: sello ABONO', async () => {
    datos.pago = aprobado('PARCIAL');
    const { raiz } = await montar(<DetallePago />);
    expect(etiquetaSello(raiz)).toMatch(/^Sello: abono/);
  });

  it('REEMPLAZADO: sin acciones ni sello', async () => {
    datos.pago = pago('p1', { estado: 'REEMPLAZADO' });
    const { raiz } = await montar(<DetallePago />);
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
    expect(sello(raiz)).toHaveLength(0);
    expect(todo(raiz)).toContain('Reemplazado');
    expect(todo(raiz)).not.toContain('Esperado');
  });

  it('RECHAZADO con motivo y mensaje: sello RECHAZADO y los muestra', async () => {
    datos.pago = pago('p1', {
      estado: 'RECHAZADO',
      motivo_rechazo: 'COMPROBANTE_ILEGIBLE',
      mensaje_rechazo: 'No se lee el valor',
    });
    const { raiz } = await montar(<DetallePago />);
    expect(hayAprobar(raiz)).toBe(false);
    expect(hayRechazar(raiz)).toBe(false);
    expect(etiquetaSello(raiz)).toMatch(/^Sello: rechazado/);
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
    expect(todo(raiz)).not.toContain('Otro');
  });

  it('RECHAZADO sin motivo (anterior a B0.6-A1): no inventa uno', async () => {
    datos.pago = pago('p1', { estado: 'RECHAZADO' });
    const { raiz } = await montar(<DetallePago />);
    const t = todo(raiz);
    expect(t).not.toMatch(/El monto no coincide|No se ve el pago|no se lee|Motivo del rechazo/);
  });

  it('la referencia también se ve en un pago ya resuelto (solo informativa)', async () => {
    datos.pago = aprobado('PAGADO', { referencia: 'REF-7K3QX-M9R2P' });
    const { raiz } = await montar(<DetallePago />);
    expect(todo(raiz)).toContain('Referencia: REF-7K3QX-M9R2P');
    expect(hayAprobar(raiz)).toBe(false);
  });
});
