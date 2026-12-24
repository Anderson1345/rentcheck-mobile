// Entrada al asistente (ASIS-A1): «Pregúntale al asistente» en el Inicio del arrendador (v6, pantalla 9) y en
// el del inquilino (pantalla 68) solo existe si capacidades.ia.activa es true; con false, sin el campo, con la
// consulta fallida o cargando, no aparece, y lo demás de la pantalla sí está.
import type { ReactNode } from 'react';
import { act } from 'react-test-renderer';

import InicioArrendador from '../../app/(arrendador)/(pestanas)/panel';
import InicioInquilino from '../../app/(inquilino)/(pestanas)/mi-panel';
import { ErrorSinConexion } from '../api/cliente';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { panelEjemplo } from '../pruebas/datosPanel';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockCapacidades = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: jest.fn(),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
// Solo responde el Panel del arrendador; lo demás queda como sin conexión.
const mockGet = jest.fn();
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a) },
}));
jest.mock('../api/auth', () => ({
  ...jest.requireActual('../api/auth'),
  obtenerCapacidades: () => mockCapacidades(),
}));

const sesionArrendador: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const sesionInquilino: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const montarArrendador = () => renderizarPantalla(<InicioArrendador />, sesionArrendador);
const montarInquilino = () =>
  renderizarPantalla(
    (<ContratoSeleccionadoProvider>{(<InicioInquilino />) as ReactNode}</ContratoSeleccionadoProvider>),
    sesionInquilino,
  );

const CONTRATO = {
  id: 'c1',
  estado: 'PROGRAMADO',
  fecha_inicio: '2027-02-01T00:00:00.000Z',
  fecha_fin: '2028-01-31T00:00:00.000Z',
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: null,
};
const PROGRAMADO = {
  contratoFinalizado: false,
  programado: true,
  estado: 'PROGRAMADO',
  fecha_inicio: CONTRATO.fecha_inicio,
  fecha_fin: CONTRATO.fecha_fin,
};
const CORREO = { verificacion_correo: false, recuperacion_contrasena: false };

beforeEach(() => {
  mockCapacidades.mockReset();
  mockPush.mockReset();
  mockGet.mockReset();
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/inquilino/contratos') return [CONTRATO];
    if (ruta === '/inquilino/contratos/c1/panel') return PROGRAMADO;
    if (!ruta.includes('/panel')) throw new ErrorSinConexion();
    const base = panelEjemplo();
    return { ...base, ocupacion: { ...base.ocupacion, unidades: 1, libres: 1 } };
  });
});

const ENTRADA_INICIO = 'Pregúntale al asistente';

describe.each([
  ['Inicio del arrendador', montarArrendador, ENTRADA_INICIO, 'Hoy te toca', '/asistente-arrendador'],
  ['Inicio del inquilino', montarInquilino, ENTRADA_INICIO, 'Tu contrato', '/asistente'],
] as const)('%s', (_pantalla, montar, entrada, lodemas, ruta) => {
  it('con ia.activa=true muestra la entrada y abre su pantalla', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: true } });
    const { raiz } = await montar();
    expect(hayBoton(raiz, entrada)).toBe(true);
    await act(async () => botonDe(raiz, entrada).props.onPress());
    expect(mockPush).toHaveBeenCalledWith(ruta);
  });

  it('con ia.activa=false NO aparece', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: false } });
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(lodemas);
    expect(hayBoton(raiz, entrada)).toBe(false);
    expect(textosDe(raiz)).not.toContain(entrada);
  });

  it('si el servidor no manda `ia` (versión anterior) NO aparece', async () => {
    mockCapacidades.mockResolvedValue(CORREO);
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(lodemas);
    expect(hayBoton(raiz, entrada)).toBe(false);
  });

  it('si la consulta falla NO aparece (y el resto de la pantalla sigue funcionando)', async () => {
    mockCapacidades.mockRejectedValue(new ErrorSinConexion());
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(lodemas);
    expect(hayBoton(raiz, entrada)).toBe(false);
  });

  it('mientras carga NO aparece', async () => {
    mockCapacidades.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(lodemas);
    expect(hayBoton(raiz, entrada)).toBe(false);
  });

  it('un valor que no es exactamente true no cuenta ("true", 1)', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: 'true' } });
    const uno = await montar();
    expect(hayBoton(uno.raiz, entrada)).toBe(false);
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: 1 } });
    const dos = await montar();
    expect(hayBoton(dos.raiz, entrada)).toBe(false);
  });
});
