import { act } from 'react-test-renderer';

import Cuenta from '../../../../../app/(arrendador)/(pestanas)/mas-arrendador';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { Boton } from '../../Boton';
import { TarjetaLlave } from '../../TarjetaLlave';

const mockPush = jest.fn();
const mockPerfil = jest.fn();
const mockPanel = jest.fn();
const mockIa = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
}));
jest.mock('../../../../consultas/perfil', () => ({ usePerfil: () => mockPerfil() }));
jest.mock('../../../../consultas/panel', () => ({ usePanelArrendador: () => mockPanel() }));
jest.mock('../../../../consultas/capacidades', () => ({ useIaActiva: () => mockIa() }));

const perfil = { nombre: 'Marta Ríos', correo: 'marta@example.com', telefono: '3000000000' };

beforeEach(() => {
  mockPush.mockClear();
  mockPerfil.mockReturnValue({ data: { ...perfil, llave_breb: null } });
  mockPanel.mockReturnValue({ data: undefined });
  mockIa.mockReturnValue(false);
});

it('muestra la llave real con opción de copiar', async () => {
  mockPerfil.mockReturnValue({ data: { ...perfil, llave_breb: '@DEMOMARTA' } });
  const { raiz } = await renderizarPantalla(<Cuenta />);
  expect(raiz.root.findByType(TarjetaLlave).props.llave).toBe('@DEMOMARTA');
  expect(hayBoton(raiz, 'Copiar')).toBe(true);
});

it('si no tiene llave, lleva al perfil para agregarla', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  expect(raiz.root.findAllByType(TarjetaLlave)).toHaveLength(0);
  await act(async () => botonDe(raiz, 'Agrega tu llave Bre-B').props.onPress());
  expect(mockPush).toHaveBeenCalledWith('/perfil');
});

it('usa los datos del panel y omite cifras cuando no están disponibles', async () => {
  mockPanel.mockReturnValue({ data: {
    pendientes: { solicitudes_abiertas: { total: 6 } },
    anio: { anio: 2026, total_actual_centavos: 125_000_000 },
  } });
  const conPanel = await renderizarPantalla(<Cuenta />);
  expect(textosDe(conPanel.raiz)).toEqual(expect.arrayContaining(['6 abiertos', '$ 1.250.000 en 2026']));
  mockPanel.mockReturnValue({ data: undefined, isError: true });
  const sinPanel = await renderizarPantalla(<Cuenta />);
  expect(hayBoton(sinPanel.raiz, 'Arreglos')).toBe(true);
  expect(hayBoton(sinPanel.raiz, 'Ingresos del año')).toBe(true);
  expect(textosDe(sinPanel.raiz).join(' ')).not.toMatch(/\d+ abiertos|\$.* en \d{4}/);
});

it('ofrece el asistente únicamente cuando la IA está activa', async () => {
  const apagada = await renderizarPantalla(<Cuenta />);
  expect(hayBoton(apagada.raiz, 'Asistente')).toBe(false);
  mockIa.mockReturnValue(true);
  const activa = await renderizarPantalla(<Cuenta />);
  expect(hayBoton(activa.raiz, 'Asistente')).toBe(true);
  await act(async () => botonDe(activa.raiz, 'Asistente').props.onPress());
  expect(mockPush).toHaveBeenCalledWith('/asistente-arrendador');
});

it('usa un cierre neutro y omite la descarga de datos', async () => {
  const { raiz } = await renderizarPantalla(<Cuenta />);
  const salir = raiz.root.findAllByType(Boton).find((boton) => boton.props.titulo === 'Cerrar sesión');
  expect(salir?.props.variante).toBe('linea');
  expect(textosDe(raiz)).not.toContain('Descargar mis datos');
  expect(hayBoton(raiz, 'Descargar mis datos')).toBe(false);
});
