// EA3 P0: el grupo público del portal con el Expo Router REAL (como en redireccionSesion.test.tsx): se abre con cualquier
// sesión, un enlace funciona con la app cerrada y, después de crear la cuenta, se sigue donde se iba.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ExpoRoot, router, Stack, Tabs, usePathname } from 'expo-router';

import { GruposPorSesion } from '../componentes/navegacion/GruposPorSesion';
import { leerPendiente, olvidarPendiente } from '../portal/pendiente';
import { useAlVolverConCuenta, usePedirCuenta, useSeguirDondeIba } from '../portal/seguir';
import type { EstadoSesion } from '../sesion/tipos';

jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  createURL: (path: string) => `yourscheme://${path}`,
  resolveScheme: () => 'yourscheme',
  addEventListener: () => ({ remove: () => undefined }),
}));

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
    return <Text>{`PANTALLA:${nombre}`}</Text>;
  };

/** Como «Preguntar»: se llena sin cuenta y al enviar la pide. */
const retomados: unknown[] = [];
const acciones: { escribir?: (t: string) => void; enviar?: () => void; entrar?: () => void } = {};
function Preguntar() {
  const [texto, setTexto] = useState('');
  const pedir = usePedirCuenta();
  useAlVolverConCuenta('preguntar', '/anuncio/K7M2QX9A/preguntar', (datos) => void retomados.push(datos));
  useEffect(() => {
    acciones.escribir = setTexto;
    acciones.enviar = () =>
      pedir({ para: 'preguntar', ruta: '/anuncio/K7M2QX9A/preguntar', quien: 'Rodrigo', datos: { texto } });
  }, [pedir, texto]);
  return <Text>{`PANTALLA:preguntar:${texto}`}</Text>;
}
function Registro() {
  const seguir = useSeguirDondeIba();
  useEffect(() => {
    acciones.entrar = () => {
      seguir();
      ponerEstado('inquilino');
    };
  });
  return <Text>PANTALLA:registro</Text>;
}

const pila = () => <Stack screenOptions={{ headerShown: false }} />;
const rutas: Record<string, () => React.JSX.Element> = {
  _layout: LayoutRaiz,
  '+not-found': pantalla('NO_ENCONTRADA'),
  '(auth)/_layout': pila,
  '(auth)/index': pantalla('bienvenida'),
  '(auth)/registro-inquilino': Registro,
  '(arrendador)/_layout': pila,
  '(arrendador)/panel': pantalla('panel'),
  '(inquilino)/_layout': pila,
  '(inquilino)/(pestanas)/_layout': () => (
    <Tabs>
      <Tabs.Screen name="mi-panel" />
    </Tabs>
  ),
  '(inquilino)/(pestanas)/mi-panel': pantalla('mi-panel'),
  '(inquilino)/charla/[id]/index': pantalla('charla'),
  '(portal)/_layout': pila,
  '(portal)/buscar': pantalla('buscar'),
  '(portal)/anuncio/[codigo]/index': pantalla('anuncio'),
  '(portal)/anuncio/[codigo]/preguntar': Preguntar,
};
const contexto = Object.assign(
  (id: string) => ({ default: rutas[id.replace(/^\.\//, '').replace(/\.\w*$/, '')] }),
  { keys: () => Object.keys(rutas).map((k) => `./${k}.js`), resolve: (k: string) => k, id: '0' },
);
/** Lo que está al frente: lo de debajo sigue montado. */
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => String(t.props.children)).filter((t) => t.startsWith('PANTALLA:'));

async function montar(url: string, estado: EstadoSesion = 'anonimo') {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  mockEstado = estado;
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(<ExpoRoot context={contexto as never} location={url} />);
  });
  return raiz;
}
const hacer = (f: () => void) => act(async () => f());

beforeEach(() => {
  sonda.ruta = '';
  retomados.length = 0;
  olvidarPendiente();
});

it.each<EstadoSesion>(['anonimo', 'inquilino', 'arrendador'])(
  'un enlace abre el anuncio con la app cerrada (%s)',
  async (estado) => {
    const raiz = await montar('/anuncio/K7M2QX9A', estado);
    expect(textos(raiz)).toContain('PANTALLA:anuncio');
    expect(sonda.ruta).toBe('/anuncio/K7M2QX9A');
  },
);

it.each<[EstadoSesion, string]>([
  ['anonimo', '/'],
  ['inquilino', '/mi-panel'],
  ['arrendador', '/panel'],
])('con la app abierta (%s), volver deja donde estaba', async (estado, desde) => {
  await montar(desde, estado);
  await hacer(() => router.push('/anuncio/K7M2QX9A' as never));
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe(desde);
});

it('sin cuenta no se abre lo que la necesita', async () => {
  await montar('/charla/c1');
  expect(sonda.ruta).toBe('/');
});

it('preguntar sin cuenta: la crea y sigue en la misma pantalla, con lo escrito, una sola vez', async () => {
  const raiz = await montar('/');
  await hacer(() => router.push('/buscar' as never));
  await hacer(() => router.push('/anuncio/K7M2QX9A' as never));
  await hacer(() => router.push('/anuncio/K7M2QX9A/preguntar' as never));
  await hacer(() => acciones.escribir?.('Hola'));
  await hacer(() => acciones.enviar?.());
  expect(sonda.ruta).toBe('/registro-inquilino');
  await hacer(() => acciones.entrar?.());
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A/preguntar');
  expect(textos(raiz)).toContain('PANTALLA:preguntar:Hola');
  expect(retomados).toEqual([{ texto: 'Hola' }]);
  expect(leerPendiente()).toBeNull();
  // Hacia atrás está el anuncio, no el registro.
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A');
  // La bienvenida ya no existe para quien entró: de Buscar en adelante, «Volver» va a su inicio (useVolver).
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/buscar');
  expect(router.canGoBack()).toBe(false);
});

it('desde un enlace, sin nada detrás, también sigue donde iba', async () => {
  await montar('/anuncio/K7M2QX9A/preguntar');
  await hacer(() => acciones.enviar?.());
  await hacer(() => acciones.entrar?.());
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A/preguntar');
  expect(retomados).toHaveLength(1);
});

it('con la sesión abierta, del anuncio se pasa a su conversación y se vuelve', async () => {
  await montar('/mi-panel', 'inquilino');
  await hacer(() => router.push('/anuncio/K7M2QX9A' as never));
  await hacer(() => router.push('/charla/c1' as never));
  expect(sonda.ruta).toBe('/charla/c1');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/anuncio/K7M2QX9A');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/mi-panel');
});
