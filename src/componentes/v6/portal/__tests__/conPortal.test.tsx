// R32: sin portal no se nota nada, y si se apaga con la app abierta se dice y se puede volver.
import { QueryClientProvider } from '@tanstack/react-query';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ErrorApi } from '../../../../api/cliente';
import { claveCapacidades, usePortalActivo } from '../../../../consultas/capacidades';
import { crearClienteDeConsultas } from '../../../../consultas/cliente-consultas';
import { clavesPortal } from '../../../../consultas/clavesPortal';
import { alTerminarLaPrueba } from '../../../../pruebas/limpieza';
import { textosDe } from '../../../../pruebas/pantallas';
import { ConPortal, SobrePortal } from '../ConPortal';

const mockCapacidades = jest.fn();
jest.mock('../../../../api/auth', () => ({ obtenerCapacidades: () => mockCapacidades() }));
jest.mock('expo-router', () => jest.requireActual('../../../../pruebas/navegacion').routerFalso);
jest.mock('../../../../sesion/SesionProvider', () => ({ useSesion: () => ({ estado: 'anonimo' }) }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const BASE = { verificacion_correo: false, recuperacion_contrasena: false };
const Entrada = () => (usePortalActivo() ? <Text>entrada</Text> : null);
let raiz: ReactTestRenderer;
async function montar(respuesta: object) {
  mockCapacidades.mockResolvedValue(respuesta);
  const cliente = nuevoCliente();
  await act(async () => {
    raiz = create(
      <QueryClientProvider client={cliente}>
        <Entrada />
        <ConPortal>
          <Text>pantalla</Text>
        </ConPortal>
      </QueryClientProvider>,
    );
  });
  await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
  return cliente;
}
afterEach(() => act(() => raiz.unmount()));
const nuevoCliente = () => {
  const cliente = crearClienteDeConsultas();
  // Sin esto, la limpieza de las consultas deja a jest esperando 5 minutos.
  alTerminarLaPrueba(() => cliente.clear());
  return cliente;
};

it('activo: sale la entrada y la pantalla', async () => {
  await montar({ ...BASE, portal: { activo: true } });
  expect(textosDe(raiz)).toEqual(['entrada', 'pantalla']);
});

it.each([
  ['el servidor publicado, que no lo tiene', BASE],
  ['apagado', { ...BASE, portal: { activo: false } }],
])('%s: no hay entrada y la pantalla lo dice', async (_n, respuesta) => {
  await montar(respuesta);
  expect(textosDe(raiz)).toContain('Ahora no está disponible');
  expect(textosDe(raiz)).not.toContain('pantalla');
  expect(textosDe(raiz)).not.toContain('entrada');
});

it('si algo del portal responde 404 se vuelve a preguntar, y al apagarse se nota sin reabrir la app', async () => {
  const cliente = await montar({ ...BASE, portal: { activo: true } });
  expect(textosDe(raiz)).toContain('pantalla');
  mockCapacidades.mockResolvedValue({ ...BASE, portal: { activo: false } });
  const pedirAlgo = () =>
    cliente
      .fetchQuery({
        queryKey: clavesPortal.anuncio('K7M2QX9A', null),
        queryFn: () => Promise.reject(new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: '' })),
        staleTime: 0,
      })
      .catch(() => undefined);
  // Recién preguntado, no insiste.
  await act(async () => void (await pedirAlgo()));
  expect(mockCapacidades).toHaveBeenCalledTimes(1);
  cliente.setQueryData(claveCapacidades, { ...BASE, portal: { activo: true } }, { updatedAt: Date.now() - 60_000 });
  await act(async () => void (await pedirAlgo()));
  await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
  expect(textosDe(raiz)).toContain('Ahora no está disponible');
});

it('en el layout, lo de debajo sigue montado', async () => {
  mockCapacidades.mockResolvedValue(BASE);
  await act(async () => {
    raiz = create(
      <QueryClientProvider client={nuevoCliente()}>
        <SobrePortal>
          <Text>navegador</Text>
        </SobrePortal>
      </QueryClientProvider>,
    );
  });
  await act(async () => void (await new Promise((r) => setTimeout(r, 5))));
  expect(textosDe(raiz)).toEqual(expect.arrayContaining(['navegador', 'Ahora no está disponible']));
});
beforeEach(() => mockCapacidades.mockReset());
