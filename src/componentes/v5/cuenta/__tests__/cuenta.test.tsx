import { act } from 'react-test-renderer';

import Cuenta from '../../../../../app/(arrendador)/(pestanas)/mas-arrendador';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { Boton } from '../../../v6/Boton';
import { TarjetaLlave } from '../../TarjetaLlave';

const mockPush = jest.fn();
const mockPerfil = jest.fn();
const mockIa = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('../../../../consultas/perfil', () => ({ usePerfil: () => mockPerfil() }));
jest.mock('../../../../consultas/capacidades', () => ({ useIaActiva: () => mockIa() }));

const perfil = { nombre: 'Marta Ríos', correo: 'marta@example.com', telefono: '3000000000' };

beforeEach(() => {
  mockPush.mockClear();
  mockPerfil.mockReturnValue({ data: { ...perfil, llave_breb: null } });
  mockIa.mockReturnValue(false);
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
  mockIa.mockReturnValue(true);
  const { raiz } = await renderizarPantalla(<Cuenta />);
  for (const puerta of ['Arreglos', 'Ingresos del año', 'Asistente', 'Avisos']) {
    expect(hayBoton(raiz, puerta)).toBe(false);
  }
});

it('dice si el asistente usa IA o está desactivado', async () => {
  const apagada = await renderizarPantalla(<Cuenta />);
  expect(textosDe(apagada.raiz)).toContain('El asistente está desactivado.');
  mockIa.mockReturnValue(true);
  const activa = await renderizarPantalla(<Cuenta />);
  expect(textosDe(activa.raiz)).toContain(
    'El asistente usa IA y solo consulta; no cambia nada.',
  );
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

it('usa un cierre neutro y omite la descarga de datos', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  const salir = raiz.root.findAllByType(Boton).find((boton) => boton.props.titulo === 'Cerrar sesión');
  expect(salir?.props.variante).toBe('secundario');
  expect(textosDe(raiz)).not.toContain('Descargar mis datos');
  expect(hayBoton(raiz, 'Descargar mis datos')).toBe(false);
});
