// Redirección al cambiar la sesión (RP13-A), con el Expo Router REAL: se monta ExpoRoot con una réplica en
// memoria de la estructura de grupos de app/ ((auth), (arrendador), (inquilino); los de rol sin index propio)
// y el componente REAL GruposPorSesion. Antes de la corrección, tras iniciar sesión la persona quedaba en
// /(arrendador) o /(inquilino) y veía +not-found.
import { useEffect, useSyncExternalStore } from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ExpoRoot, Stack, Tabs, usePathname } from 'expo-router';

import { GruposPorSesion } from '../componentes/navegacion/GruposPorSesion';
import type { EstadoSesion } from '../sesion/tipos';

jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  createURL: (path: string) => `yourscheme://${path}`,
  resolveScheme: () => 'yourscheme',
  addEventListener: () => ({ remove: () => undefined }),
}));

// ---- Sesión controlable desde la prueba ----
let estado: EstadoSesion = 'anonimo';
const oyentes = new Set<() => void>();
function ponerEstado(nuevo: EstadoSesion) {
  estado = nuevo;
  oyentes.forEach((oyente) => oyente());
}
const useEstado = () =>
  useSyncExternalStore(
    (cb) => {
      oyentes.add(cb);
      return () => void oyentes.delete(cb);
    },
    () => estado,
  );

// La ruta actual que ve el enrutador, anotada desde un efecto (no se escribe nada durante el render).
const sonda = { ruta: '' };
function Sonda() {
  const ruta = usePathname();
  useEffect(() => {
    sonda.ruta = ruta;
  }, [ruta]);
  return null;
}
function LayoutRaiz() {
  return (
    <>
      <Sonda />
      <GruposPorSesion estado={useEstado()} />
    </>
  );
}

const pantalla = (nombre: string) =>
  function Pantalla() {
    return <Text>{`PANTALLA:${nombre}`}</Text>;
  };

// Misma forma que app/: los grupos de rol arrancan en /panel y /mi-panel (sin index propio).
const rutas: Record<string, () => React.JSX.Element> = {
  _layout: LayoutRaiz,
  '+not-found': pantalla('NO_ENCONTRADA'),
  '(auth)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
  '(auth)/index': pantalla('bienvenida'),
  '(auth)/login-arrendador': pantalla('login-arrendador'),
  '(auth)/login-inquilino': pantalla('login-inquilino'),
  '(auth)/activar/[codigo]': pantalla('activar'),
  '(arrendador)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
  '(arrendador)/(pestanas)/_layout': () => (
    <Tabs>
      <Tabs.Screen name="panel" />
      <Tabs.Screen name="inmuebles" />
    </Tabs>
  ),
  '(arrendador)/(pestanas)/panel': pantalla('panel'),
  '(arrendador)/(pestanas)/inmuebles': pantalla('inmuebles'),
  '(inquilino)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
  '(inquilino)/(pestanas)/_layout': () => (
    <Tabs>
      <Tabs.Screen name="mi-panel" />
    </Tabs>
  ),
  '(inquilino)/(pestanas)/mi-panel': pantalla('mi-panel'),
};

/** `require.context` en memoria (lo mismo que hace expo-router/testing-library, sin su dependencia). */
function contextoEnMemoria(archivos: typeof rutas) {
  return Object.assign(
    (id: string) => ({ default: archivos[id.replace(/^\.\//, '').replace(/\.\w*$/, '')] }),
    {
      keys: () => Object.keys(archivos).map((clave) => `./${clave}.js`),
      resolve: (clave: string) => clave,
      id: '0',
    },
  );
}

function visibles(raiz: ReactTestRenderer): string[] {
  return raiz.root
    .findAllByType(Text)
    .map((t) => String(t.props.children))
    .filter((t) => t.startsWith('PANTALLA:'))
    .map((t) => t.replace('PANTALLA:', ''));
}

async function montar(url: string): Promise<ReactTestRenderer> {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(<ExpoRoot context={contextoEnMemoria(rutas) as never} location={url} />);
  });
  return raiz;
}
const cambiarA = (nuevo: EstadoSesion) => act(async () => ponerEstado(nuevo));

beforeEach(() => {
  estado = 'anonimo';
  sonda.ruta = '';
});

describe('iniciar sesión lleva directo al inicio del rol (nunca a +not-found)', () => {
  it.each([
    ['/login-arrendador', 'arrendador', 'panel', '/panel'],
    ['/login-inquilino', 'inquilino', 'mi-panel', '/mi-panel'],
    ['/', 'arrendador', 'panel', '/panel'],
    ['/', 'inquilino', 'mi-panel', '/mi-panel'],
    // Activación por código: un enlace profundo dentro de (auth) que termina con sesión iniciada.
    ['/activar/RC-ABCD-2345', 'inquilino', 'mi-panel', '/mi-panel'],
  ] as const)('desde %s como %s → %s', async (desde, rol, pantallaEsperada, rutaEsperada) => {
    const raiz = await montar(desde);
    expect(visibles(raiz)).not.toContain('NO_ENCONTRADA');
    await cambiarA(rol);
    expect(visibles(raiz)).toEqual([pantallaEsperada]);
    expect(sonda.ruta).toBe(rutaEsperada);
  });

  it('el registro del arrendador (desde /login-arrendador) también termina en /panel', async () => {
    const raiz = await montar('/login-arrendador');
    await cambiarA('arrendador');
    expect(visibles(raiz)).toEqual(['panel']);
  });
});

describe('cerrar sesión lleva a la bienvenida (sin pantalla de aviso)', () => {
  it.each([
    ['/panel', 'arrendador'],
    ['/mi-panel', 'inquilino'],
    ['/inmuebles', 'arrendador'],
  ] as const)('desde %s (%s) → bienvenida en /', async (desde, rol) => {
    estado = rol;
    const raiz = await montar(desde);
    await cambiarA('anonimo');
    expect(visibles(raiz)).toEqual(['bienvenida']);
    expect(sonda.ruta).toBe('/');
  });

  it('una sesión vencida (el 401 vuelve a anónimo) también cae en la bienvenida', async () => {
    estado = 'inquilino';
    const raiz = await montar('/mi-panel');
    await cambiarA('anonimo');
    expect(visibles(raiz)).toEqual(['bienvenida']);
  });
});

describe('+not-found se conserva para lo que de verdad no existe', () => {
  it('una ruta inexistente sin sesión muestra +not-found', async () => {
    const raiz = await montar('/esto-no-existe');
    expect(visibles(raiz)).toEqual(['NO_ENCONTRADA']);
  });

  it('una ruta inexistente con sesión también', async () => {
    estado = 'arrendador';
    const raiz = await montar('/esto-no-existe');
    expect(visibles(raiz)).toEqual(['NO_ENCONTRADA']);
  });
});

describe('rutas de otro rol: nunca se ve la pantalla del rol equivocado', () => {
  it('un inquilino que abre /panel no ve el panel del arrendador', async () => {
    estado = 'inquilino';
    const raiz = await montar('/panel');
    expect(visibles(raiz)).not.toContain('panel');
  });

  it('con sesión, un enlace de activación lleva al inicio del rol (no queda en el grupo de acceso)', async () => {
    estado = 'inquilino';
    const raiz = await montar('/activar/RC-ABCD-2345');
    expect(visibles(raiz)).toEqual(['mi-panel']);
  });
});
