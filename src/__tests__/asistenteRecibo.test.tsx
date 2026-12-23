// "Mis recibos" con ?pagoId (ASIS-A1): el botón de recibo del asistente lleva directo al recibo de ese
// pago. Sin el parámetro, la pantalla se comporta como siempre (ver recibosInquilino.test.tsx).
import { act } from 'react-test-renderer';

import MisRecibos from '../../app/(inquilino)/mi-contrato/[id]/recibos';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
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
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('expo-linking', () => ({ openURL: jest.fn().mockResolvedValue(true) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn() },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const RECIBO = {
  numero: 124,
  etiqueta: 'R-000124',
  emitido_en: '2026-10-06T15:00:00.000Z',
  hash_sha256: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
  url_verificacion: 'https://api.test/verificar/recibo/AAAA',
  url_firmada: 'https://b.test/s/r124.pdf?token=X',
};

function responder(url: string): Promise<unknown> {
  if (url === '/inquilino/contratos/c1/recibos') {
    return Promise.resolve([
      {
        pago_id: 'p2',
        periodo: '2026-10-01T00:00:00.000Z',
        monto_centavos: 150_000_000,
        recibo: {
          numero: 124,
          etiqueta: 'R-000124',
          emitido_en: RECIBO.emitido_en,
          url_firmada: null,
        },
      },
    ]);
  }
  if (url === '/inquilino/contratos/c1/pagos/p2/recibo') return Promise.resolve(RECIBO);
  return Promise.reject(new Error(`Ruta inesperada: ${url}`));
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });

const montar = () =>
  renderizarPantalla(
    <ContratoSeleccionadoProvider>
      <MisRecibos />
    </ContratoSeleccionadoProvider>,
    sesion,
  );

beforeEach(() => {
  mockGet.mockReset().mockImplementation(responder);
});

describe('Mis recibos con ?pagoId', () => {
  it('abre de una vez la hoja del recibo de ese pago (pide el recibo de nuevo)', async () => {
    mockParams = { id: 'c1', pagoId: 'p2' };
    const { raiz } = await montar();
    await esperar();
    expect(llamadasA('/inquilino/contratos/c1/pagos/p2/recibo')).toBe(1);
    expect(textosDe(raiz)).toContain('R-000124');
    expect(textosDe(raiz)).toContain('Emitido el 06/10/2026');
    expect(textosDe(raiz)).toContain('Descargar y compartir');
  });

  it('sin pagoId muestra la lista y no abre ninguna hoja', async () => {
    mockParams = { id: 'c1' };
    await montar();
    await esperar();
    expect(llamadasA('/inquilino/contratos/c1/pagos/p2/recibo')).toBe(0);
    expect(llamadasA('/inquilino/contratos/c1/recibos')).toBe(1);
  });
});
