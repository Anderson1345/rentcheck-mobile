// Quién ve lo tuyo (EA1-C, C7): los enlaces abiertos y tus datos, con la app entera y el borde simulado.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import QuienVe from '../../app/(arrendador)/quien-ve';
import { ErrorApi } from '../api/cliente';
import { crearToken } from '../pruebas/crearToken';
import { navegacion } from '../pruebas/navegacion';
import { renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Quien Arrienda', correo: 'a@ejemplo.com' },
};
const abrir = async () => {
  const { raiz } = await renderizarPantalla(<QuienVe />, sesion);
  await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
  return raiz;
};
const tocar = (raiz: ReactTestRenderer, testID: string) =>
  act(async () =>
    raiz.root
      .findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0]
      .props.onPress(),
  );
const enlace = (id: string, estado: string) => ({
  id,
  estado,
  proposito: 'VER_RECIBO',
  vence_en: '2100-01-01T00:00:00.000Z',
});

beforeEach(() => {
  servidor.reiniciar();
  navegacion.reiniciar({});
  servidor.cuando('GET /auth/capacidades', { ia: { activa: true } });
});

it('dice cuántos enlaces siguen abiertos y lleva a cada lugar', async () => {
  servidor.cuando('GET /enlaces', [
    enlace('e1', 'VIGENTE'),
    enlace('e2', 'VIGENTE'),
    enlace('e3', 'VENCIDO'),
  ]);
  const raiz = await abrir();
  expect(textosDe(raiz)).toContain('2 abiertos');
  expect(textosDe(raiz)).toContain('El asistente usa IA y solo consulta; no cambia nada.');
  await tocar(raiz, 'ver-enlaces');
  await tocar(raiz, 'tus-datos');
  expect(navegacion.push.mock.calls.map(([ruta]) => ruta)).toEqual(['/enlaces', '/tus-datos']);
});

it('sin enlaces abiertos, o si el servidor no contesta, no dice ningún número', async () => {
  servidor.cuando('GET /enlaces', [enlace('e3', 'VENCIDO')]);
  expect(textosDe(await abrir()).join(' ')).not.toMatch(/abierto/);
  servidor.cuando(
    'GET /enlaces',
    new ErrorApi({ status: 404, codigo: null, mensaje: 'x' } as ConstructorParameters<
      typeof ErrorApi
    >[0]),
  );
  const raiz = await abrir();
  expect(textosDe(raiz)).toContain('Enlaces que enviaste');
  expect(textosDe(raiz).join(' ')).not.toMatch(/abierto/);
});
