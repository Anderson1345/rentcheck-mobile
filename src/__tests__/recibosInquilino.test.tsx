// Recibos del inquilino (N1-A): "Mis recibos" (lista, vacío, generar el que falta, URL nula, 404), la
// hoja con descargar / verificar / copiar huella, y el paz y salvo del contrato. Cada descarga vuelve a
// pedir el recurso: la URL firmada de la lista nunca se usa ni se guarda.
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { act } from 'react-test-renderer';

import MisRecibos from '../../app/(inquilino)/mi-contrato/[id]/recibos';
import { ErrorApi } from '../api/cliente';
import { PazYSalvoInquilino } from '../componentes/recibos/PazYSalvo';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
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
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn() },
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const HUELLA = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';
const RECIBO_124 = {
  numero: 124,
  etiqueta: 'R-000124',
  emitido_en: '2026-10-06T15:00:00.000Z',
  hash_sha256: HUELLA,
  url_verificacion: 'https://api.test/verificar/recibo/AAAA',
};
const RECIBO_123 = {
  numero: 123,
  etiqueta: 'R-000123',
  emitido_en: '2026-09-06T15:00:00.000Z',
  hash_sha256: HUELLA,
  url_verificacion: 'https://api.test/verificar/recibo/BBBB',
};

const datos: {
  lista: unknown;
  frescos: Record<string, unknown>;
  pazYSalvo: unknown;
  cuenta: unknown;
} = {
  lista: [],
  frescos: {},
  pazYSalvo: [],
  cuenta: null,
};

function responder(url: string): Promise<unknown> {
  let valor: unknown;
  const recibo = /^\/inquilino\/contratos\/c1\/pagos\/(\w+)\/recibo$/.exec(url);
  const pazYSalvo = /^\/inquilino\/contratos\/c1\/paz-y-salvo\/(\w+)$/.exec(url);
  if (url === '/inquilino/contratos/c1/recibos') valor = datos.lista;
  else if (recibo) valor = datos.frescos[recibo[1]];
  else if (url === '/inquilino/contratos/c1/estado-cuenta') valor = datos.cuenta;
  else if (url === '/inquilino/contratos/c1/paz-y-salvo') valor = datos.pazYSalvo;
  else if (pazYSalvo) valor = datos.frescos[pazYSalvo[1]];
  else valor = new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

const montar = (pantalla: React.ReactElement) =>
  renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
type Montado = Awaited<ReturnType<typeof montar>>;
type Raiz = Montado['raiz'];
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
const porEtiqueta = (raiz: Raiz, etiqueta: string) => {
  const nodo = raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  )[0];
  if (!nodo) throw new Error(`No hay un control "${etiqueta}"`);
  return nodo;
};
const tocar = async (raiz: Raiz, etiqueta: string) => {
  await act(async () => {
    porEtiqueta(raiz, etiqueta).props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
/** Espera (sin depender de cuánto tarde cada máquina) a que se cumpla algo que llega por cadena de peticiones. */
const esperarHasta = async (condicion: () => boolean) => {
  for (let i = 0; i < 100 && !condicion(); i++) await esperar();
};

const SIN_ARCHIVO = 'Archivo no disponible por ahora. Intenta de nuevo en unos minutos.';

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [mockGet, mockDescargar, mockCompartir, mockBorrar]) m.mockReset();
  (Linking.openURL as jest.Mock).mockClear();
  (Clipboard.setStringAsync as jest.Mock).mockClear();
  mockGet.mockImplementation(responder);
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/x' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  mockParams = { id: 'c1' };
  datos.lista = [
    {
      pago_id: 'p2',
      periodo: '2026-10-01T00:00:00.000Z',
      monto_centavos: 150_000_000,
      recibo: {
        numero: 124,
        etiqueta: 'R-000124',
        emitido_en: '2026-10-06T15:00:00.000Z',
        url_firmada: 'https://b.test/s/r124.pdf?token=SECRETO-DE-LA-LISTA',
      },
    },
    {
      pago_id: 'p1',
      periodo: '2026-09-01T00:00:00.000Z',
      monto_centavos: 150_000_000,
      recibo: null,
    },
  ];
  datos.frescos = {
    p2: { ...RECIBO_124, url_firmada: 'https://b.test/s/r124.pdf?token=FRESCO-124' },
    p1: { ...RECIBO_123, url_firmada: 'https://b.test/s/r123.pdf?token=FRESCO-123' },
  };
  datos.pazYSalvo = [];
  datos.cuenta = new Error('sin estado de cuenta');
});

describe('Mis recibos', () => {
  it('lista los pagos aprobados en el orden del servidor: mes, monto y etiqueta; "Generar recibo" si falta', async () => {
    const { raiz } = await montar(<MisRecibos />);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/recibos');
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Octubre de 2026',
        'R-000124',
        'Septiembre de 2026',
        'Generar recibo',
      ]),
    );
    expect(t.filter((x) => x === '$1.500.000')).toHaveLength(2);
    expect(t.indexOf('Octubre de 2026')).toBeLessThan(t.indexOf('Septiembre de 2026'));
  });

  it('error al cargar: mensaje y "Reintentar" vuelve a pedir la lista', async () => {
    datos.lista = new ErrorApi({ status: 500, codigo: null, mensaje: 'caído' });
    const { raiz } = await montar(<MisRecibos />);
    const antes = llamadasA('/inquilino/contratos/c1/recibos');
    datos.lista = [];
    await pulsar(raiz, 'Reintentar');
    expect(llamadasA('/inquilino/contratos/c1/recibos')).toBeGreaterThan(antes);
    expect(todo(raiz)).toContain('Aún no hay recibos');
  });

  it('sin pagos aprobados: estado vacío', async () => {
    datos.lista = [];
    const { raiz } = await montar(<MisRecibos />);
    expect(todo(raiz)).toContain('Cuando tu arrendador apruebe un pago, aquí aparecerá su recibo.');
  });

  it('tocar una fila con recibo pide el recibo de nuevo y abre la hoja con etiqueta, fecha y huella', async () => {
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    expect(llamadasA('/inquilino/contratos/c1/pagos/p2/recibo')).toBe(1);
    const t = todo(raiz);
    expect(t).toContain('R-000124');
    expect(t).toContain('06/10/2026');
    expect(t).toContain('abcdef012345');
    expect(t).not.toContain(HUELLA);
    for (const boton of ['Descargar y compartir', 'Verificar autenticidad', 'Copiar huella']) {
      expect(hayBoton(raiz, boton)).toBe(true);
    }
  });

  it.each([
    ['PAGADO', 'PAGADO'],
    ['PARCIAL', 'ABONO'],
  ])('el papel lleva mes, valor y el sello del mes %s: %s', async (estado, sello) => {
    datos.cuenta = {
      estadoPago: 'al_dia',
      periodos: [
        {
          periodo: '2026-10-01T00:00:00.000Z',
          fechaLimite: '2026-10-05T00:00:00.000Z',
          canonVigenteCentavos: 150_000_000,
          estado,
          montoAprobadoCentavos: 150_000_000,
        },
      ],
    };
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    expect(textosDe(raiz)).toContain('Arriendo de octubre de 2026');
    expect(textosDe(raiz)).toContain(sello);
  });

  it('sin el estado de cuenta, el papel va sin sello (no se inventa)', async () => {
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    expect(raiz.root.findAll((n) => n.props.testID === 'sello')).toHaveLength(0);
  });

  it('"Descargar y compartir" vuelve a pedir el recibo: usa la URL fresca, nunca la de la lista', async () => {
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    await pulsar(raiz, 'Descargar y compartir');
    // una al abrir la hoja y otra justo antes de descargar
    expect(llamadasA('/inquilino/contratos/c1/pagos/p2/recibo')).toBe(2);
    expect(mockDescargar).toHaveBeenCalledTimes(1);
    expect(mockDescargar.mock.calls[0][0]).toBe('https://b.test/s/r124.pdf?token=FRESCO-124');
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/recibo-R-000124.pdf');
    expect(mockCompartir.mock.calls[0][1]).toMatchObject({ dialogTitle: 'Compartir recibo' });
  });

  it('con la URL nula dice que el archivo no está disponible y no descarga', async () => {
    datos.frescos.p2 = { ...RECIBO_124, url_firmada: null };
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    await pulsar(raiz, 'Descargar y compartir');
    expect(todo(raiz)).toContain(SIN_ARCHIVO);
    expect(mockDescargar).not.toHaveBeenCalled();
  });

  it('"Verificar autenticidad" abre el enlace público; "Copiar huella" copia la huella completa', async () => {
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    await pulsar(raiz, 'Verificar autenticidad');
    expect(Linking.openURL).toHaveBeenCalledWith('https://api.test/verificar/recibo/AAAA');
    await pulsar(raiz, 'Copiar huella');
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(HUELLA);
  });

  it('"Generar recibo": llama al recibo del pago (que lo crea) y descarga; la lista se vuelve a pedir', async () => {
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Septiembre de 2026');
    expect(llamadasA('/inquilino/contratos/c1/pagos/p1/recibo')).toBe(1);
    expect(mockDescargar.mock.calls[0][0]).toBe('https://b.test/s/r123.pdf?token=FRESCO-123');
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/recibo-R-000123.pdf');
    await esperarHasta(() => llamadasA('/inquilino/contratos/c1/recibos') >= 2);
    expect(llamadasA('/inquilino/contratos/c1/recibos')).toBe(2);
  });

  it('"Generar recibo" con la URL nula: mensaje de archivo no disponible', async () => {
    datos.frescos.p1 = { ...RECIBO_123, url_firmada: null };
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Septiembre de 2026');
    expect(todo(raiz)).toContain(SIN_ARCHIVO);
    expect(mockDescargar).not.toHaveBeenCalled();
  });

  it('un error al generar se muestra en español', async () => {
    datos.frescos.p1 = new ErrorApi({
      status: 409,
      codigo: 'PAGO_NO_APROBADO',
      mensaje: 'x',
    });
    const { raiz } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Septiembre de 2026');
    expect(todo(raiz)).toContain('Solo los pagos aprobados tienen recibo.');
  });

  it('un 404 en la lista: el mismo "No encontramos este contrato" del portal', async () => {
    datos.lista = new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' });
    const { raiz } = await montar(<MisRecibos />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
  });

  it('la URL firmada no queda en la caché de consultas', async () => {
    const { raiz, cliente } = await montar(<MisRecibos />);
    await pulsar(raiz, 'Octubre de 2026');
    const guardado = JSON.stringify(
      cliente
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(guardado).not.toContain('SECRETO-DE-LA-LISTA');
    expect(guardado).not.toContain('FRESCO-124');
    expect(guardado).not.toContain('token=');
  });
});

describe('Paz y salvo del inquilino', () => {
  const doc = (extra: Record<string, unknown> = {}) => ({
    id: 'd1',
    numero: 45,
    etiqueta: 'PS-000045',
    fecha_corte: '2026-10-02T00:00:00.000Z',
    emitido_en: '2026-10-02T17:00:00.000Z',
    codigo_verificacion: 'ABCDEFGHJKLMNPQRSTUV',
    url_firmada: 'https://b.test/s/ps.pdf?token=SECRETO-PS',
    hash_sha256: HUELLA,
    url_verificacion: 'https://api.test/verificar/paz-y-salvo/ABCDEFGHJKLMNPQRSTUV',
    anulado: false,
    ...extra,
  });

  it('vacío: dice que el arrendador puede emitirlo; el inquilino no emite', async () => {
    const { raiz } = await montar(<PazYSalvoInquilino contratoId="c1" />);
    expect(todo(raiz)).toContain(
      'Tu arrendador puede emitirte un paz y salvo cuando estés al día.',
    );
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(false);
  });

  it('lista etiqueta, fecha de corte y chip "Anulado"; descarga con la URL fresca y verifica', async () => {
    datos.pazYSalvo = [doc(), doc({ id: 'd0', etiqueta: 'PS-000044', anulado: true })];
    datos.frescos.d1 = doc({ url_firmada: 'https://b.test/s/ps.pdf?token=FRESCO-PS' });
    const { raiz } = await montar(<PazYSalvoInquilino contratoId="c1" />);
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'PS-000045',
        'Hasta el 2 de octubre de 2026',
        'PS-000044',
        'Hasta el 2 de octubre de 2026. Anulado',
      ]),
    );

    await tocar(raiz, 'Enviar o descargar PS-000045');
    expect(llamadasA('/inquilino/contratos/c1/paz-y-salvo/d1')).toBe(1);
    expect(mockDescargar.mock.calls[0][0]).toBe('https://b.test/s/ps.pdf?token=FRESCO-PS');
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/paz-y-salvo-PS-000045.pdf');
    expect(mockCompartir.mock.calls[0][1]).toMatchObject({ dialogTitle: 'Compartir paz y salvo' });

    await tocar(raiz, 'Comprobar que PS-000045 es auténtico');
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://api.test/verificar/paz-y-salvo/ABCDEFGHJKLMNPQRSTUV',
    );
  });

  it('URL nula al descargar: mensaje de archivo no disponible', async () => {
    datos.pazYSalvo = [doc()];
    datos.frescos.d1 = doc({ url_firmada: null });
    const { raiz } = await montar(<PazYSalvoInquilino contratoId="c1" />);
    await tocar(raiz, 'Enviar o descargar PS-000045');
    expect(todo(raiz)).toContain(SIN_ARCHIVO);
    expect(mockDescargar).not.toHaveBeenCalled();
  });
});
