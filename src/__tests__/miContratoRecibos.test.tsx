// Paz y salvo del inquilino (N1-A; v6): se abre desde «Tu contrato» y es solo lectura (el inquilino no lo crea). Los
// recibos viven en «Mis pagos», mes por mes.
import type { ReactNode } from 'react';
import { act } from 'react-test-renderer';

import MiContrato from '../../app/(inquilino)/mi-contrato/[id]/index';
import PazYSalvoDelInquilino from '../../app/(inquilino)/mi-contrato/[id]/paz-y-salvo';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();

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

const DETALLE = {
  contratoId: 'c1',
  unidad: { id: 'u-c1' },
  estado: 'ACTIVO',
  programado: false,
  canon_centavos: 150_000_000,
  dia_pago: 5,
  forma_pago: 'Transferencia',
  deposito_centavos: null,
  datos_recaudo: null,
  arrendador: { nombre: 'Marta Ríos', telefono: null, llave_breb: null },
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  documentos: [],
  incrementos_ipc: [],
  terminacion_anticipada: { estado: 'NINGUNA' },
  aviso_no_renovacion: { estado: 'NINGUNO', puede_dar: false, puede_cancelar: false },
  fotos_entrega: [],
};

const datos: { pazYSalvo: unknown[] } = { pazYSalvo: [] };

function responder(url: string): Promise<unknown> {
  const mapa: Record<string, unknown> = {
    '/inquilino/contratos': [
      {
        id: 'c1',
        estado: 'ACTIVO',
        fecha_inicio: '2026-01-01T00:00:00.000Z',
        fecha_fin: '2026-12-31T00:00:00.000Z',
        unidad: { id: 'u-c1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
        inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
        estado_pago: 'al_dia',
      },
    ],
    '/inquilino/contratos/c1': DETALLE,
    '/inquilino/contratos/c1/paz-y-salvo': datos.pazYSalvo,
  };
  return url in mapa
    ? Promise.resolve(mapa[url])
    : Promise.reject(new Error(`Ruta inesperada: ${url}`));
}

const montar = (pantalla: ReactNode) =>
  renderizarPantalla(<ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>, sesion);

beforeEach(() => {
  jest.restoreAllMocks();
  fijarReloj();
  mockGet.mockReset().mockImplementation(responder);
  mockPush.mockReset();
  datos.pazYSalvo = [];
});
afterEach(() => restaurarReloj());

describe('Paz y salvo del inquilino', () => {
  it('la fila «Paz y salvo» abre la pantalla del paz y salvo de ese contrato', async () => {
    const { raiz } = await montar(<MiContrato />);
    await act(async () => {
      botonDe(raiz, 'Paz y salvo').props.onPress();
    });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/paz-y-salvo',
      params: { id: 'c1' },
    });
  });

  it('paz y salvo vacío: mensaje, y el inquilino no tiene cómo crearlo', async () => {
    const { raiz } = await montar(<PazYSalvoDelInquilino />);
    const t = textosDe(raiz);
    expect(t).toContain('Paz y salvo');
    expect(t).toContain('Tu arrendador puede crearte uno cuando estés al día.');
    expect(hayBoton(raiz, 'Crear paz y salvo')).toBe(false);
  });

  it('con paz y salvo emitidos los lista con su fecha de corte', async () => {
    datos.pazYSalvo = [
      {
        id: 'd1',
        numero: 45,
        etiqueta: 'PS-000045',
        fecha_corte: '2026-10-02T00:00:00.000Z',
        emitido_en: '2026-10-02T17:00:00.000Z',
        codigo_verificacion: 'ABCDEFGHJKLMNPQRSTUV',
        url_firmada: 'https://b.test/s/ps.pdf?token=SECRETO',
        hash_sha256: 'abc',
        url_verificacion: 'https://api.test/verificar/paz-y-salvo/ABC',
        anulado: false,
      },
    ];
    const { raiz } = await montar(<PazYSalvoDelInquilino />);
    const t = textosDe(raiz);
    expect(t).toContain('PS-000045');
    expect(t).toContain('Hasta el 2 de octubre de 2026');
  });
});
