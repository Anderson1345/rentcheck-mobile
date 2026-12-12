// Recibo en «Revisar comprobante» del arrendador (N1-A, rediseño v5 RD5-1): el recibo en papel solo existe
// con el pago APROBADO y se pide al abrir («Generando recibo…»); descarga con la URL fresca, verifica y copia
// la huella; un 409 PAGO_NO_APROBADO refresca el pago.
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { act } from 'react-test-renderer';

import DetallePago from '../../app/(arrendador)/pago/[id]';
import { ErrorApi } from '../api/cliente';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'p1' }),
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
  api: { get: (...a: unknown[]) => mockGet(...a), patch: jest.fn(), post: jest.fn() },
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const HUELLA = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const pago = (estado: string) => ({
  id: 'p1',
  arrendador_id: 'a1',
  contrato_id: 'c1',
  monto_centavos: 100_000_000,
  fecha_reportada: '2026-10-06T00:00:00.000Z',
  periodo: '2026-10-01T00:00:00.000Z',
  estado,
  motivo_rechazo: null,
  mensaje_rechazo: null,
  referencia: 'REF-AAAAA-BBBBB',
  creado_en: '2026-10-06T15:00:00.000Z',
  actualizado_en: '2026-10-06T15:00:00.000Z',
  comprobante_url: null,
  comprobante_tipo: null,
  periodo_cuenta: null,
  contrato: {
    id: 'c1',
    unidad: { nombre: 'Apto 302', inmueble: { direccion: 'Calle 45 # 12-30' } },
    inquilino: { id: 'i1', nombre: 'Camilo Pardo', cedula: '1', telefono: '3001234567' },
  },
});
const recibo = (url: string | null) => ({
  numero: 123,
  etiqueta: 'R-000123',
  emitido_en: '2026-10-06T15:00:00.000Z',
  url_firmada: url,
  hash_sha256: HUELLA,
  url_verificacion: 'https://api.test/verificar/recibo/ABCDEFGHJKLMNPQRSTUV',
});

const datos: { pago: unknown; recibo: unknown } = { pago: pago('APROBADO'), recibo: recibo('x') };

function responder(url: string): Promise<unknown> {
  let valor: unknown;
  if (url === '/pagos/p1') valor = datos.pago;
  else if (url === '/pagos/p1/recibo') valor = datos.recibo;
  else if (url === '/pagos?estado=PENDIENTE') valor = [];
  else valor = new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

const montar = () => renderizarPantalla(<DetallePago />, sesion);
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
/** Espera (sin depender de cuánto tarde cada máquina) a que se cumpla algo que llega por cadena de peticiones. */
const esperarHasta = async (condicion: () => boolean) => {
  for (let i = 0; i < 100 && !condicion(); i++) await esperar();
};

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [mockGet, mockDescargar, mockCompartir, mockBorrar]) m.mockReset();
  (Linking.openURL as jest.Mock).mockClear();
  (Clipboard.setStringAsync as jest.Mock).mockClear();
  mockGet.mockImplementation(responder);
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/x' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  datos.pago = pago('APROBADO');
  datos.recibo = recibo('https://b.test/s/r.pdf?token=FRESCO-1');
});

describe('recibo en papel de «Revisar comprobante»', () => {
  const hayPapel = (raiz: Raiz) =>
    raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'papel').length > 0;

  it('con el pago APROBADO el recibo en papel se pide al abrir y muestra su número', async () => {
    const { raiz } = await montar();
    await esperarHasta(() => todo(raiz).includes('R-000123'));
    expect(hayPapel(raiz)).toBe(true);
    expect(llamadasA('/pagos/p1/recibo')).toBe(1);
    expect(todo(raiz)).toContain('Recibo R-000123');
  });

  it('con el pago PENDIENTE no hay recibo ni se pide', async () => {
    datos.pago = pago('PENDIENTE');
    const { raiz } = await montar();
    await esperar();
    expect(hayPapel(raiz)).toBe(false);
    expect(todo(raiz)).not.toContain('Recibo de arriendo');
    expect(hayBoton(raiz, 'Descargar PDF')).toBe(false);
    expect(llamadasA('/pagos/p1/recibo')).toBe(0);
  });

  it('con el pago RECHAZADO tampoco', async () => {
    datos.pago = pago('RECHAZADO');
    const { raiz } = await montar();
    await esperar();
    expect(hayPapel(raiz)).toBe(false);
    expect(hayBoton(raiz, 'Descargar PDF')).toBe(false);
    expect(llamadasA('/pagos/p1/recibo')).toBe(0);
  });

  it('muestra la etiqueta, la fecha y los primeros 12 caracteres de la huella', async () => {
    const { raiz } = await montar();
    await esperarHasta(() => todo(raiz).includes('R-000123'));
    expect(mockGet).toHaveBeenCalledWith('/pagos/p1/recibo');
    const t = todo(raiz);
    expect(t).toContain('R-000123');
    expect(t).toContain('06/10/2026');
    expect(t).toContain('0123456789ab');
    expect(t).not.toContain(HUELLA);
    expect(hayBoton(raiz, 'Descargar PDF')).toBe(true);
    expect(hayBoton(raiz, 'Verificar autenticidad')).toBe(true);
    expect(hayBoton(raiz, 'Copiar huella')).toBe(true);
  });

  it('"Descargar PDF" pide el recibo de nuevo y usa la URL fresca', async () => {
    const { raiz, cliente } = await montar();
    await esperarHasta(() => hayBoton(raiz, 'Descargar PDF'));
    datos.recibo = recibo('https://b.test/s/r.pdf?token=FRESCO-2');
    await pulsar(raiz, 'Descargar PDF');
    expect(llamadasA('/pagos/p1/recibo')).toBe(2);
    expect(mockDescargar).toHaveBeenCalledTimes(1);
    expect(mockDescargar.mock.calls[0][0]).toBe('https://b.test/s/r.pdf?token=FRESCO-2');
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/recibo-R-000123.pdf');
    expect(mockCompartir.mock.calls[0][1]).toMatchObject({ dialogTitle: 'Compartir recibo' });
    // La URL firmada no se queda en la caché de consultas.
    const guardado = JSON.stringify(cliente.getQueryCache().getAll().map((q) => q.state.data));
    expect(guardado).not.toContain('FRESCO');
  });

  it('url_firmada nula: "Archivo no disponible por ahora…" y no descarga', async () => {
    const { raiz } = await montar();
    await esperarHasta(() => hayBoton(raiz, 'Descargar PDF'));
    datos.recibo = recibo(null);
    await pulsar(raiz, 'Descargar PDF');
    expect(todo(raiz)).toContain(
      'Archivo no disponible por ahora. Intenta de nuevo en unos minutos.',
    );
    expect(mockDescargar).not.toHaveBeenCalled();
  });

  it('"Verificar autenticidad" abre url_verificacion; "Copiar huella" copia la huella completa', async () => {
    const { raiz } = await montar();
    await esperarHasta(() => hayBoton(raiz, 'Verificar autenticidad'));
    await pulsar(raiz, 'Verificar autenticidad');
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://api.test/verificar/recibo/ABCDEFGHJKLMNPQRSTUV',
    );
    await pulsar(raiz, 'Copiar huella');
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(HUELLA);
  });

  it('409 PAGO_NO_APROBADO: refresca el pago y el recibo se oculta', async () => {
    // La primera lectura del pago dice APROBADO; al refrescar, el servidor ya lo tiene PENDIENTE.
    let lecturasDelPago = 0;
    mockGet.mockImplementation((url: string) => {
      if (url === '/pagos/p1')
        return Promise.resolve(pago(++lecturasDelPago === 1 ? 'APROBADO' : 'PENDIENTE'));
      return responder(url);
    });
    datos.recibo = new ErrorApi({ status: 409, codigo: 'PAGO_NO_APROBADO', mensaje: 'x' });
    const { raiz } = await montar();
    await esperarHasta(() => !hayPapel(raiz));
    expect(llamadasA('/pagos/p1')).toBeGreaterThanOrEqual(2);
    expect(hayPapel(raiz)).toBe(false);
    expect(todo(raiz)).not.toContain('R-000123');
    expect(hayBoton(raiz, 'Descargar PDF')).toBe(false);
  });

  it('un error de red al pedir el recibo se muestra, el recibo sale sin número y deja reintentar', async () => {
    datos.recibo = new ErrorApi({ status: 500, codigo: 'ERROR_INTERNO', mensaje: 'x' });
    const { raiz } = await montar();
    await esperarHasta(() => hayBoton(raiz, 'Reintentar'));
    expect(todo(raiz)).toContain('Ocurrió un error en el servidor');
    expect(todo(raiz)).toContain('Recibo sin número por ahora.');
    datos.recibo = recibo('https://b.test/s/r.pdf?token=OK');
    await pulsar(raiz, 'Reintentar');
    expect(todo(raiz)).toContain('R-000123');
  });
});
