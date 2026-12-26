import { act } from 'react-test-renderer';

import Cuenta from '../../../../../app/(arrendador)/(pestanas)/mas-arrendador';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { Boton } from '../../Boton';
import { TarjetaLlave } from '../../TarjetaLlave';

const mockPush = jest.fn();
const mockPerfil = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('../../../../consultas/perfil', () => ({ usePerfil: () => mockPerfil() }));

const perfil = { nombre: 'Marta Ríos', correo: 'marta@example.com', telefono: '3000000000' };

beforeEach(() => {
  mockPush.mockClear();
  mockPerfil.mockReturnValue({ data: { ...perfil, llave_breb: null } });
});

it('muestra la llave real con opción de copiar', async () => {
  mockPerfil.mockReturnValue({ data: { ...perfil, llave_breb: '@DEMOMARTA' } });
  const { raiz } = await renderizarPantalla(<Cuenta />);
  expect(raiz.root.findByType(TarjetaLlave).props.llave).toBe('@DEMOMARTA');
  expect(hayBoton(raiz, 'Copiar la llave')).toBe(true);
});

it('si no tiene llave, lleva al perfil para agregarla', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  expect(raiz.root.findAllByType(TarjetaLlave)).toHaveLength(0);
  await act(async () => botonDe(raiz, 'Agrega tu llave Bre-B').props.onPress());
  expect(mockPush).toHaveBeenCalledWith('/perfil');
});

it('no repite lo que ya está en Inicio, Pagos e Inmuebles', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  for (const puerta of ['Arreglos', 'Ingresos del año', 'Asistente', 'Enlaces que enviaste']) {
    expect(hayBoton(raiz, puerta)).toBe(false);
  }
});

it('si el perfil no carga, se puede reintentar y salir', async () => {
  const refetch = jest.fn();
  mockPerfil.mockReturnValue({ data: undefined, isError: true, error: new Error('x'), refetch });
  const { raiz } = await renderizarPantalla(<Cuenta />);
  await act(async () => botonDe(raiz, 'Reintentar').props.onPress());
  expect(refetch).toHaveBeenCalledTimes(1);
  expect(hayBoton(raiz, 'Agrega tu llave Bre-B')).toBe(false);
  expect(hayBoton(raiz, 'Cerrar sesión')).toBe(true);
});

it('tres puertas, siempre en el mismo orden', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  const tocar = async (testID: string) =>
    act(async () =>
      raiz.root
        .findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0]
        .props.onPress(),
    );
  for (const clave of ['perfil', 'avisos', 'quien-ve']) await tocar(`puerta-${clave}`);
  expect(mockPush.mock.calls.map(([ruta]) => ruta)).toEqual([
    '/perfil',
    '/avisos-celular',
    '/quien-ve',
  ]);
});

it('cerrar sesión va en texto y omite la descarga de datos', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  expect(raiz.root.findAllByType(Boton)).toHaveLength(0);
  expect(hayBoton(raiz, 'Cerrar sesión')).toBe(true);
  expect(textosDe(raiz)).not.toContain('Descargar mis datos');
  expect(hayBoton(raiz, 'Descargar mis datos')).toBe(false);
});
