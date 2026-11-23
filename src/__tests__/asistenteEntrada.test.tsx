// Entrada al asistente (ASIS-A1): la fila "Asistente" de "Más" (arrendador e inquilino) solo existe si
// capacidades.ia.activa es true; con false, sin el campo, con la consulta fallida o cargando, no aparece.
import type { ReactNode } from 'react';
import { act } from 'react-test-renderer';

import MasArrendador from '../../app/(arrendador)/(pestanas)/mas-arrendador';
import MasInquilino from '../../app/(inquilino)/(pestanas)/mas';
import { ErrorSinConexion } from '../api/cliente';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockCapacidades = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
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

const montarArrendador = () => renderizarPantalla(<MasArrendador />, sesionArrendador);
const montarInquilino = () =>
  renderizarPantalla(
    (<ContratoSeleccionadoProvider>{(<MasInquilino />) as ReactNode}</ContratoSeleccionadoProvider>),
    sesionInquilino,
  );

const CORREO = { verificacion_correo: false, recuperacion_contrasena: false };

beforeEach(() => {
  mockCapacidades.mockReset();
  mockPush.mockReset();
});

describe.each([
  ['arrendador', montarArrendador, '/asistente-arrendador'],
  ['inquilino', montarInquilino, '/asistente'],
] as const)('Más del %s', (_rol, montar, ruta) => {
  it('con ia.activa=true muestra "Asistente" y abre su pantalla', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: true } });
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Asistente')).toBe(true);
    await act(async () => botonDe(raiz, 'Asistente').props.onPress());
    expect(mockPush).toHaveBeenCalledWith(ruta);
  });

  it('con ia.activa=false NO aparece', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: false } });
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Asistente')).toBe(false);
    expect(textosDe(raiz)).not.toContain('Asistente');
  });

  it('si el servidor no manda `ia` (versión anterior) NO aparece', async () => {
    mockCapacidades.mockResolvedValue(CORREO);
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Asistente')).toBe(false);
  });

  it('si la consulta falla NO aparece (y el resto de "Más" sigue funcionando)', async () => {
    mockCapacidades.mockRejectedValue(new ErrorSinConexion());
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Asistente')).toBe(false);
    expect(hayBoton(raiz, 'Cerrar sesión')).toBe(true);
  });

  it('mientras carga NO aparece', async () => {
    mockCapacidades.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Asistente')).toBe(false);
  });

  it('un valor que no es exactamente true no cuenta ("true", 1)', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: 'true' } });
    const uno = await montar();
    expect(hayBoton(uno.raiz, 'Asistente')).toBe(false);
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: 1 } });
    const dos = await montar();
    expect(hayBoton(dos.raiz, 'Asistente')).toBe(false);
  });
});
