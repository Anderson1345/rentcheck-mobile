// Paz y salvo del arrendador (N1-A; en la v6 tiene su propia pantalla): lista, emisión con confirmación
// (201 nuevo, 200 ya existía), cada 409 con su mensaje, doble toque = una petición y "sin respuesta"
// que vuelve a leer la lista antes de dejar reintentar. La app no decide si procede: lo dice el servidor.
import * as Linking from 'expo-linking';
import { Alert } from 'react-native';
import { act } from 'react-test-renderer';

import PazYSalvo from '../../app/(arrendador)/contrato/[id]/paz-y-salvo';
import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPostConEstado = jest.fn();
const mockPush = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'c1' }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: (...a: unknown[]) => mockBorrar(...a),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('expo-linking', () => ({ openURL: jest.fn().mockResolvedValue(true) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: jest.fn(),
    postConEstado: (...a: unknown[]) => mockPostConEstado(...a),
  },
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const HUELLA = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';
const doc = (id: string, etiqueta: string, extra: Record<string, unknown> = {}) => ({
  id,
  numero: Number(etiqueta.slice(3)),
  etiqueta,
  fecha_corte: '2026-10-02T00:00:00.000Z',
  emitido_en: '2026-10-02T17:00:00.000Z',
  codigo_verificacion: 'ABCDEFGHJKLMNPQRSTUV',
  url_firmada: 'https://b.test/s/ps.pdf?token=SECRETO-LISTA',
  hash_sha256: HUELLA,
  url_verificacion: `https://api.test/verificar/paz-y-salvo/${etiqueta}`,
  anulado: false,
  ...extra,
});

const datos: { estado: string; lista: unknown[]; fresco: unknown; cuenta: unknown } = {
  estado: 'ACTIVO',
  lista: [],
  fresco: null,
  cuenta: null,
};
const periodo = (mes: string, estado: string) => ({
  id: `p-${mes}`,
  periodo: `${mes}-01T00:00:00.000Z`,
  fecha_limite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 150_000_000,
  montoAprobadoCentavos: 0,
  estado,
});

function responder(url: string): Promise<unknown> {
  let valor: unknown;
  if (url === '/contratos/c1') {
    valor = {
      id: 'c1',
      estado: datos.estado,
      unidad: { nombre: 'Apto 302' },
      inquilino: { nombre: 'Camilo Pardo' },
    };
  } else if (url === '/contratos/c1/estado-cuenta') valor = datos.cuenta;
  else if (url === '/contratos/c1/paz-y-salvo') valor = [...datos.lista];
  else if (url === '/contratos/c1/paz-y-salvo/d1') valor = datos.fresco;
  else valor = new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

const montar = async () => {
  const r = await renderizarPantalla(<PazYSalvo />, sesion);
  // Primero llega el contrato y después su estado de cuenta y la lista.
  await esperar();
  await esperar();
  return r;
};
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
const tocar = async (raiz: Raiz, etiqueta: string) => {
  const nodo = raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  )[0];
  if (!nodo) throw new Error(`No hay un control "${etiqueta}"`);
  await act(async () => {
    nodo.props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
let alerta: jest.SpyInstance;
const confirmar = async (n = 0) => {
  await act(async () => {
    alerta.mock.calls[n][2][1].onPress();
  });
  await esperar();
};
/** Espera (sin depender de cuánto tarde cada máquina) a que se cumpla algo que llega por cadena de peticiones. */
const esperarHasta = async (condicion: () => boolean) => {
  for (let i = 0; i < 100 && !condicion(); i++) await esperar();
};
/** Toca «Crear paz y salvo», confirma el aviso y espera a que la emisión (y la relectura) termine. */
const emitir = async (raiz: Raiz) => {
  await pulsar(raiz, 'Crear paz y salvo');
  await confirmar(alerta.mock.calls.length - 1);
  await esperarHasta(() => !/Creando…|Verificando…/.test(todo(raiz)));
};
const conflicto = (detalles: unknown) =>
  new ErrorApi({ status: 409, codigo: 'PAZ_Y_SALVO_NO_PROCEDE', mensaje: 'x', detalles });

const AVISO =
  'Certifica que el inquilino está al día en cánones hasta hoy. No cubre servicios públicos, administración, daños ni depósito.';

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [mockGet, mockPostConEstado, mockPush, mockDescargar, mockCompartir, mockBorrar])
    m.mockReset();
  (Linking.openURL as jest.Mock).mockClear();
  mockGet.mockImplementation(responder);
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/x' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  datos.estado = 'ACTIVO';
  datos.lista = [];
  datos.cuenta = { estadoPago: 'al_dia', periodos: [periodo('2026-10', 'PAGADO')] };
  datos.fresco = doc('d1', 'PS-000045', { url_firmada: 'https://b.test/s/ps.pdf?token=FRESCO' });
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

describe('los que ya hay', () => {
  it('lista etiqueta, fecha de corte y «Anulado»; sin ninguno, explica qué es', async () => {
    const vacio = await montar();
    expect(todo(vacio.raiz)).toContain(
      'El paz y salvo es el papel que dice que ya no te deben nada.',
    );
    expect(vacio.raiz.root.findAll((n) => n.props.testID === 'lista-paz-y-salvo')).toHaveLength(0);

    datos.lista = [doc('d1', 'PS-000045'), doc('d0', 'PS-000044', { anulado: true })];
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'PS-000045',
        'Hasta el 2 de octubre de 2026',
        'PS-000044',
        'Hasta el 2 de octubre de 2026. Anulado',
      ]),
    );
  });

  it('descargar pide el documento de nuevo (URL fresca) y lo comparte como paz y salvo', async () => {
    datos.lista = [doc('d1', 'PS-000045')];
    const { raiz, cliente } = await montar();
    await tocar(raiz, 'Enviar o descargar PS-000045');
    expect(llamadasA('/contratos/c1/paz-y-salvo/d1')).toBe(1);
    expect(mockDescargar.mock.calls[0][0]).toBe('https://b.test/s/ps.pdf?token=FRESCO');
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/paz-y-salvo-PS-000045.pdf');
    expect(mockCompartir.mock.calls[0][1]).toMatchObject({ dialogTitle: 'Compartir paz y salvo' });
    const guardado = JSON.stringify(
      cliente
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(guardado).not.toContain('token=');
  });

  it('descargar con url_firmada nula: mensaje de archivo no disponible', async () => {
    datos.lista = [doc('d1', 'PS-000045')];
    datos.fresco = doc('d1', 'PS-000045', { url_firmada: null });
    const { raiz } = await montar();
    await tocar(raiz, 'Enviar o descargar PS-000045');
    expect(todo(raiz)).toContain(
      'Archivo no disponible por ahora. Intenta de nuevo en unos minutos.',
    );
    expect(mockDescargar).not.toHaveBeenCalled();
  });

  it('verificar abre url_verificacion', async () => {
    datos.lista = [doc('d1', 'PS-000045')];
    const { raiz } = await montar();
    await tocar(raiz, 'Comprobar que PS-000045 es auténtico');
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://api.test/verificar/paz-y-salvo/PS-000045',
    );
  });
});

describe('quién ve «Crear paz y salvo»', () => {
  it.each(['ACTIVO', 'VENCIDO', 'TERMINADO_ANTICIPADAMENTE'])('contrato %s: sí', async (estado) => {
    datos.estado = estado;
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(true);
  });

  it.each(['PROGRAMADO', 'CANCELADO'])('contrato %s: no', async (estado) => {
    datos.estado = estado;
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(false);
  });
});

describe('según el estado de cuenta', () => {
  it('al día: lo dice y deja crearlo', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Camilo está al día', 'Ya puedes darle el paz y salvo']),
    );
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(true);
  });

  it('si debe: «Todavía no se puede» y el botón lleva a lo que debe, sin pedir nada al servidor', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('2026-08', 'VENCIDO'), periodo('2026-09', 'PARCIAL')],
    };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Todavía no se puede', 'Camilo debe 2 meses']),
    );
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(false);
    await pulsar(raiz, 'Ver lo que debe');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
    expect(mockPostConEstado).not.toHaveBeenCalled();
  });

  it.each([
    ['con un pago por revisar', { estadoPago: 'al_dia', periodos: [periodo('2026-10', 'EN_REVISION')] }],
    ['si no carga', new ErrorSinConexion()],
  ])('%s no afirma que esté al día; decide el servidor', async (_nombre, cuenta) => {
    datos.cuenta = cuenta;
    const { raiz } = await montar();
    expect(todo(raiz)).not.toContain('está al día');
    expect(todo(raiz)).not.toContain('Todavía no se puede');
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(true);
  });
});

describe('crear', () => {
  it('pide confirmación con lo que certifica y lo que no; cancelar no emite', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Crear paz y salvo');
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(alerta.mock.calls[0][0]).toBe('Crear paz y salvo');
    expect(alerta.mock.calls[0][1]).toBe(AVISO);
    expect(mockPostConEstado).not.toHaveBeenCalled();
  });

  it('201: "Paz y salvo PS-000045 creado" y se agrega a la lista', async () => {
    const nuevo = doc('d1', 'PS-000045');
    mockPostConEstado.mockImplementation(async () => {
      datos.lista = [nuevo];
      return { status: 201, cuerpo: nuevo };
    });
    const { raiz } = await montar();
    await emitir(raiz);
    expect(mockPostConEstado).toHaveBeenCalledWith('/contratos/c1/paz-y-salvo');
    expect(todo(raiz)).toContain('Paz y salvo PS-000045 creado');
    expect(textosDe(raiz)).toContain('PS-000045');
    expect(llamadasA('/contratos/c1/paz-y-salvo')).toBe(2);
  });

  it('200: "Ya creaste el paz y salvo de hoy" y se muestra ese', async () => {
    const existente = doc('d1', 'PS-000045');
    datos.lista = [existente];
    mockPostConEstado.mockResolvedValue({ status: 200, cuerpo: existente });
    const { raiz } = await montar();
    await emitir(raiz);
    expect(todo(raiz)).toContain('Ya creaste el paz y salvo de hoy');
    expect(todo(raiz)).not.toContain('PS-000045 creado');
    expect(textosDe(raiz).filter((x) => x === 'PS-000045')).toHaveLength(1);
  });

  it('409 DEUDA_VENCIDA: cantidad y total en pesos', async () => {
    mockPostConEstado.mockRejectedValue(
      conflicto({ motivo: 'DEUDA_VENCIDA', cantidad: 2, total_pendiente_centavos: 300_000_000 }),
    );
    const { raiz } = await montar();
    await emitir(raiz);
    expect(todo(raiz)).toContain('No se puede emitir: hay 2 períodos vencidos por $3.000.000');
  });

  it('409 PAGO_EN_REVISION: pide revisar el comprobante y lleva a revisar pagos', async () => {
    mockPostConEstado.mockRejectedValue(conflicto({ motivo: 'PAGO_EN_REVISION' }));
    const { raiz } = await montar();
    await emitir(raiz);
    expect(todo(raiz)).toContain('Primero revisa el comprobante pendiente');
    await pulsar(raiz, 'Ir a revisar pagos');
    expect(mockPush).toHaveBeenCalledWith('/pagos-arrendador');
  });

  it('409 ESTADO_CONTRATO', async () => {
    mockPostConEstado.mockRejectedValue(conflicto({ motivo: 'ESTADO_CONTRATO' }));
    const { raiz } = await montar();
    await emitir(raiz);
    expect(todo(raiz)).toContain('Este contrato no admite paz y salvo en su estado actual');
  });

  it('409 sin detalles: mensaje general (no inventa cifras)', async () => {
    mockPostConEstado.mockRejectedValue(conflicto(undefined));
    const { raiz } = await montar();
    await emitir(raiz);
    expect(todo(raiz)).toContain('No se puede emitir el paz y salvo por ahora');
  });

  it('doble toque = una petición; el botón queda bloqueado mientras dura', async () => {
    let terminar!: (v: unknown) => void;
    mockPostConEstado.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await montar();
    await pulsar(raiz, 'Crear paz y salvo');
    // El mismo «Crear» del aviso confirmado dos veces seguidas.
    await act(async () => {
      alerta.mock.calls[0][2][1].onPress();
      alerta.mock.calls[0][2][1].onPress();
    });
    expect(mockPostConEstado).toHaveBeenCalledTimes(1);
    // Con la petición en curso, volver a tocar el botón no abre otro aviso.
    await act(async () => {
      raiz.root
        .findAll((n) => n.props.accessibilityRole === 'button' && n.props.disabled === true)
        .forEach((n) => n.props.onPress?.());
    });
    expect(alerta).toHaveBeenCalledTimes(1);
    await act(async () => {
      terminar({ status: 201, cuerpo: doc('d1', 'PS-000045') });
    });
    await esperar();
    expect(mockPostConEstado).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['tiempo agotado', () => new ErrorTimeout()],
    ['sin conexión', () => new ErrorSinConexion()],
  ])(
    'sin respuesta (%s): vuelve a leer la lista antes de dejar reintentar',
    async (_nombre, crearError) => {
      mockPostConEstado.mockRejectedValueOnce(crearError());
      const { raiz } = await montar();
      expect(llamadasA('/contratos/c1/paz-y-salvo')).toBe(1);
      // La emisión llegó al servidor aunque la respuesta se perdió: la lista ya la trae.
      datos.lista = [doc('d1', 'PS-000045')];
      await emitir(raiz);
      expect(llamadasA('/contratos/c1/paz-y-salvo')).toBe(2);
      expect(textosDe(raiz)).toContain('PS-000045');
      expect(todo(raiz)).toContain('No pudimos confirmar si se emitió');
      expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(true);

      // Reintentar es seguro: el servidor devuelve el de hoy con 200.
      mockPostConEstado.mockResolvedValueOnce({ status: 200, cuerpo: doc('d1', 'PS-000045') });
      await emitir(raiz);
      expect(mockPostConEstado).toHaveBeenCalledTimes(2);
      expect(todo(raiz)).toContain('Ya creaste el paz y salvo de hoy');
    },
  );

  it('si tampoco se puede releer la lista, no deja reintentar: ofrece "Verificar"', async () => {
    mockPostConEstado.mockRejectedValueOnce(new ErrorTimeout());
    const { raiz } = await montar();
    mockGet.mockImplementation((url: string) =>
      url === '/contratos/c1/paz-y-salvo' ? Promise.reject(new ErrorSinConexion()) : responder(url),
    );
    await emitir(raiz);
    expect(hayBoton(raiz, 'Verificar')).toBe(true);
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(false);
    mockGet.mockImplementation(responder);
    await pulsar(raiz, 'Verificar');
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(true);
  });
});
