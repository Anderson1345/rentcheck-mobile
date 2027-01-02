// EA3 P2 con el Expo Router real: la pública lleva a la pestaña de quien tiene cuenta, pero nunca mientras está debajo de otra
// pantalla; quien arrienda se queda en ella.
import { useEffect, useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';

import { ExpoRoot, router, Stack, Tabs, usePathname } from 'expo-router';

import BuscarPublico from '../../app/(portal)/buscar';
import { GruposPorSesion } from '../componentes/navegacion/GruposPorSesion';
import type { EstadoSesion } from '../sesion/tipos';

jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  createURL: (path: string) => `yourscheme://${path}`,
  resolveScheme: () => 'yourscheme',
  addEventListener: () => ({ remove: () => undefined }),
}));
jest.mock('../componentes/v6/portal/Buscar', () => ({ Buscar: () => null }));

let mockEstado: EstadoSesion = 'anonimo';
const mockOyentes = new Set<() => void>();
const ponerEstado = (nuevo: EstadoSesion) => {
  mockEstado = nuevo;
  mockOyentes.forEach((o) => o());
};
const mockUseEstado = () =>
  // eslint-disable-next-line react-hooks/rules-of-hooks -- el nombre lo exige jest.mock
  useSyncExternalStore(
    (cb) => {
      mockOyentes.add(cb);
      return () => void mockOyentes.delete(cb);
    },
    () => mockEstado,
  );
jest.mock('../sesion/SesionProvider', () => ({ useSesion: () => ({ estado: mockUseEstado() }) }));

const sonda = { ruta: '' };
function LayoutRaiz() {
  const ruta = usePathname();
  useEffect(() => {
    sonda.ruta = ruta;
  }, [ruta]);
  return <GruposPorSesion estado={mockUseEstado()} />;
}
const pantalla = (nombre: string) =>
  function Pantalla() {
    return <Text>{nombre}</Text>;
  };
const pila = () => <Stack screenOptions={{ headerShown: false }} />;
const rutas: Record<string, () => React.JSX.Element> = {
  _layout: LayoutRaiz,
  '+not-found': pantalla('nada'),
  '(auth)/_layout': pila,
  '(auth)/index': pantalla('bienvenida'),
  '(arrendador)/_layout': pila,
  '(arrendador)/panel': pantalla('panel'),
  '(inquilino)/_layout': pila,
  '(inquilino)/(pestanas)/_layout': () => (
    <Tabs>
      <Tabs.Screen name="mi-panel" />
      <Tabs.Screen name="buscar-arriendo" />
    </Tabs>
  ),
  '(inquilino)/(pestanas)/mi-panel': pantalla('mi-panel'),
  '(inquilino)/(pestanas)/buscar-arriendo': pantalla('buscar-arriendo'),
  '(inquilino)/mis-busquedas': pantalla('mis-busquedas'),
  '(portal)/_layout': pila,
  '(portal)/avisame': pantalla('avisame'),
  '(portal)/buscar': BuscarPublico,
  '(portal)/anuncio/[codigo]/index': pantalla('anuncio'),
};
const contexto = Object.assign(
  (id: string) => ({ default: rutas[id.replace(/^\.\//, '').replace(/\.\w*$/, '')] }),
  { keys: () => Object.keys(rutas).map((k) => `./${k}.js`), resolve: (k: string) => k, id: '0' },
);
async function montar(url: string, estado: EstadoSesion) {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  mockEstado = estado;
  await act(async () => void create(<ExpoRoot context={contexto as never} location={url} />));
}
const hacer = (f: () => void) => act(async () => f());

it('con la sesión de quien busca abre la pestaña', async () => {
  await montar('/buscar', 'inquilino');
  expect(sonda.ruta).toBe('/buscar-arriendo');
});

it.each<EstadoSesion>(['anonimo', 'arrendador'])('%s se queda en la pública', async (estado) => {
  await montar('/buscar', estado);
  expect(sonda.ruta).toBe('/buscar');
});

it('al entrar desde un anuncio, el anuncio sigue al frente; «Volver» deja en la pestaña', async () => {
  await montar('/', 'anonimo');
  await hacer(() => router.push('/buscar' as never));
  await hacer(() => router.push('/anuncio/K7M2QX9A' as never));
  await hacer(() => ponerEstado('inquilino'));
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/buscar-arriendo');
});

it('al entrar desde la misma lista se pasa a la pestaña', async () => {
  await montar('/buscar', 'anonimo');
  await hacer(() => ponerEstado('inquilino'));
  expect(sonda.ruta).toBe('/buscar-arriendo');
});

it.each(['/mis-busquedas', '/buscar-arriendo'])('de «Avísame», abierto desde %s, a Mis búsquedas: una sola vez en la pila', async (desde) => {
  await montar('/mi-panel', 'inquilino');
  await hacer(() => router.navigate(desde as never));
  await hacer(() => router.push('/avisame' as never));
  await hacer(() => router.dismissTo('/mis-busquedas' as never));
  expect(sonda.ruta).toBe('/mis-busquedas');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe(desde === '/mis-busquedas' ? '/mi-panel' : '/buscar-arriendo');
});

it.each(['/mi-panel', '/buscar-arriendo'])('un aviso abre el anuncio en lugar de Mis búsquedas: «Volver» deja en %s', async (desde) => {
  await montar('/mi-panel', 'inquilino');
  await hacer(() => router.navigate(desde as never));
  // Como MisBusquedas al encontrar el anuncio del aviso.
  await hacer(() => router.push({ pathname: '/mis-busquedas', params: { anuncio: 'an-9' } } as never));
  await hacer(() => {
    router.back();
    router.push('/anuncio/K7M2QX9A' as never);
  });
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe(desde);
});
