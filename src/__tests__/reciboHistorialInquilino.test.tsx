// Historial de pagos del inquilino (N1-A): cada pago APROBADO tiene "Ver recibo", que abre la misma hoja
// de Mis recibos; los demás estados no la tienen.
import * as Linking from 'expo-linking';
import { Alert } from 'react-native';
import { act } from 'react-test-renderer';

import PagosInquilino from '../../app/(inquilino)/(pestanas)/pagos';
import type { PagoRespuesta } from '../api/pagos';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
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
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('expo-linking', () => ({ openURL: jest.fn().mockResolvedValue(true) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn() },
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

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const pago = (id: string, periodo: string, estado: string) =>
  ({
    id,
    arrendador_id: 'a1',
    contrato_id: 'c1',
    monto_centavos: 150_000_000,
    fecha_reportada: '2026-09-06T00:00:00.000Z',
    periodo,
    estado,
    motivo_rechazo: null,
    mensaje_rechazo: null,
    comprobante_url: null,
    comprobante_tipo: null,
    periodo_cuenta: null,
    referencia: 'REF-AAAAA-BBBBB',
    creado_en: '2026-09-06T15:00:00.000Z',
    actualizado_en: '2026-09-06T15:00:00.000Z',
  }) as unknown as PagoRespuesta;

const HUELLA = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const datos: { pagos: PagoRespuesta[] } = { pagos: [] };

function responder(url: string): Promise<unknown> {
  const mapa: Record<string, unknown> = {
    '/inquilino/contratos': [
      {
        id: 'c1',
        estado: 'ACTIVO',
        fecha_inicio: '2026-01-01T00:00:00.000Z',
        fecha_fin: '2027-12-31T00:00:00.000Z',
        unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
        inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
        estado_pago: 'al_dia',
      },
    ],
    '/inquilino/contratos/c1': { contratoId: 'c1', estado: 'ACTIVO', datos_recaudo: null },
    // RD5-8d: la pestaña se arma con el estado de cuenta y la lista de recibos.
    '/inquilino/contratos/c1/estado-cuenta': { estadoPago: 'al_dia', periodos: [] },
    '/inquilino/contratos/c1/recibos': [],
    '/inquilino/contratos/c1/panel': {
      contrato_id: 'c1',
      estado: 'ACTIVO',
      fecha_fin: '2027-12-31T00:00:00.000Z',
      dias_restantes: 400,
      canon_vigente_centavos: 150_000_000,
      estado_pago: 'al_dia',
      proximo_periodo: {
        periodo: '2026-10-01T00:00:00.000Z',
        fecha_limite: '2026-10-05T00:00:00.000Z',
        monto_centavos: 150_000_000,
        estado: 'PENDIENTE',
        referencia: 'REF-AAAAA-BBBBB',
      },
      periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
    },
    '/pagos/mios?contratoId=c1': datos.pagos,
    '/inquilino/contratos/c1/pagos/p1/recibo': {
      numero: 123,
      etiqueta: 'R-000123',
      emitido_en: '2026-09-07T15:00:00.000Z',
      url_firmada: 'https://b.test/s/r.pdf?token=FRESCO',
      hash_sha256: HUELLA,
      url_verificacion: 'https://api.test/verificar/recibo/ABC',
    },
  };
  const valor = url in mapa ? mapa[url] : new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}

const montar = () =>
  renderizarPantalla(
    <ContratoSeleccionadoProvider>
      <PagosInquilino />
    </ContratoSeleccionadoProvider>,
    sesion,
  );
type Raiz = Awaited<ReturnType<typeof montar>>['raiz'];
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    const porEtiqueta = raiz.root.findAll((n) => typeof n.props.onPress === "function" && n.props.accessibilityRole === "button" && n.props.accessibilityLabel === titulo)[0];
    (porEtiqueta ?? botonDe(raiz, titulo)).props.onPress();
  });
  await esperar();
};
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

beforeEach(() => {
  jest.restoreAllMocks();
  fijarReloj();
  for (const m of [mockGet, mockDescargar, mockCompartir, mockBorrar]) m.mockReset();
  (Linking.openURL as jest.Mock).mockClear();
  mockGet.mockImplementation(responder);
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/x' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  datos.pagos = [
    pago('p1', '2026-09-01T00:00:00.000Z', 'APROBADO'),
    pago('p2', '2026-08-01T00:00:00.000Z', 'PENDIENTE'),
    pago('p3', '2026-07-01T00:00:00.000Z', 'RECHAZADO'),
  ];
});
afterEach(() => restaurarReloj());

describe('"Ver recibo" en el historial de Pagos del inquilino', () => {
  it('solo el pago APROBADO tiene la acción', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Lo que he enviado');
    await act(async () => {
      for (const fila of raiz.root.findAll((n) => typeof n.props.onPress === "function" && String(n.props.testID ?? "").startsWith("pago-historial-"))) {
        fila.props.onPress();
      }
    });
    const acciones = raiz.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        String(n.props.accessibilityLabel ?? '').startsWith('Ver recibo de'),
    );
    expect(acciones.map((n) => n.props.accessibilityLabel)).toEqual(['Ver recibo de Septiembre de 2026']);
  });

  it('abre la hoja: pide el recibo del pago y ofrece descargar, verificar y copiar la huella', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Lo que he enviado');
    await act(async () => {
      for (const fila of raiz.root.findAll((n) => typeof n.props.onPress === "function" && String(n.props.testID ?? "").startsWith("pago-historial-"))) {
        fila.props.onPress();
      }
    });
    await act(async () => {
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Ver recibo de Septiembre de 2026')
        .props.onPress();
    });
    await esperar();
    expect(llamadasA('/inquilino/contratos/c1/pagos/p1/recibo')).toBe(1);
    expect(textosDe(raiz)).toContain('R-000123');
    for (const boton of ['Descargar y compartir', 'Verificar autenticidad', 'Copiar huella']) {
      expect(hayBoton(raiz, boton)).toBe(true);
    }
    await pulsar(raiz, 'Descargar y compartir');
    expect(llamadasA('/inquilino/contratos/c1/pagos/p1/recibo')).toBe(2);
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/recibo-R-000123.pdf');
    await pulsar(raiz, 'Cerrar');
    expect(hayBoton(raiz, 'Descargar y compartir')).toBe(false);
  });
});
