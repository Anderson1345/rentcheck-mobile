// expo-router para estas pruebas: los layouts de verdad pintan la pantalla abierta, y cada toque deja anotado a dónde
// llevó. Las rutas salen de app/, no de una lista.
import { type ComponentType, type ReactNode, useEffect } from 'react';
import { Text } from 'react-native';

import type { RolSesion } from '../src/sesion/tipos';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as { readdirSync(r: string, o: object): string[] };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('node:path') as { join(...p: string[]): string };
declare const __dirname: string;

export type Href = string | { pathname: string; params?: Record<string, unknown> };
export interface Salto {
  como: 'push' | 'replace' | 'dismissTo' | 'back' | 'redirect';
  a: Href | null;
}
export interface Archivo {
  grupo: string;
  partes: string[];
  archivo: string;
  pestana: boolean;
}

const APP = path.join(__dirname, '..', 'app');
const archivos: Archivo[] = fs
  .readdirSync(APP, { recursive: true })
  .filter((f) => f.endsWith('.tsx') && !/_layout|\+/.test(f))
  .map((f) => {
    const sin = f.replace(/\.tsx$/, '').split('/');
    return {
      grupo: sin[0],
      partes: sin.filter((p) => !p.startsWith('(') && p !== 'index'),
      archivo: path.join(APP, f),
      pestana: sin[1] === '(pestanas)',
    };
  });
const GRUPO: Record<RolSesion | 'anonimo', string> = {
  arrendador: '(arrendador)',
  inquilino: '(inquilino)',
  anonimo: '(auth)',
};
/** Buscar y ver un anuncio abren con cualquier sesión y sin ella. */
const PUBLICO = '(portal)';
const esDe = (rol: RolSesion | 'anonimo') => (a: Archivo) => a.grupo === GRUPO[rol] || a.grupo === PUBLICO;
/** Todas las rutas de un rol, como las escribe la app: «/contrato/[id]/acuerdo». Las públicas son de todos. */
export const rutasDe = (rol: RolSesion | 'anonimo') =>
  archivos.filter(esDe(rol)).map((a) => `/${a.partes.join('/')}`).sort();

const esVariable = (p: string) => p.startsWith('[');

/** Qué archivo de app/ abre una dirección para ese rol, y con qué parámetros. Falla si no hay ninguno. */
export function resolver(rol: RolSesion | 'anonimo', href: Href) {
  const { pathname, params = {} } = typeof href === 'string' ? { pathname: href } : href;
  const [camino, consulta = ''] = pathname.split('?');
  const partes = camino.split('/').filter((p) => p && !p.startsWith('('));
  const candidatos = archivos
    .filter((a) => esDe(rol)(a) && a.partes.length === partes.length)
    .filter((a) => a.partes.every((p, i) => p === partes[i] || esVariable(p)))
    // Primero la que coincide con más palabras fijas: «nuevo» antes que «[id]».
    .sort((a, b) => b.partes.filter((p, i) => p === partes[i]).length - a.partes.filter((p, i) => p === partes[i]).length);
  const cual = candidatos[0];
  if (!cual) throw new Error(`Ninguna pantalla de ${rol} abre «${pathname}»`);
  const todos: Record<string, string> = {};
  for (const par of consulta.split('&').filter(Boolean)) {
    const [k, v = ''] = par.split('=');
    todos[k] = decodeURIComponent(v);
  }
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) todos[k] = String(v);
  cual.partes.forEach((p, i) => {
    if (esVariable(p) && !esVariable(partes[i])) todos[p.slice(1, -1)] = decodeURIComponent(partes[i]);
  });
  const faltan = cual.partes.filter((p) => esVariable(p) && !todos[p.slice(1, -1)]);
  if (faltan.length > 0) throw new Error(`«${pathname}» se abre sin ${faltan.join(', ')}`);
  return { ...cual, ruta: `/${cual.partes.join('/')}`, params: todos };
}

/** Lo que se ve ahora. Lo pone `abrir` (telefono.tsx). */
export const actual = {
  pantalla: null as ReactNode,
  pestanas: null as ComponentType | null,
  nombre: '',
  grupo: '',
  camino: '/',
  params: {} as Record<string, string>,
  saltos: [] as Salto[],
  hayAnterior: true,
  /** Hay algo escrito y la app pregunta antes de salir. */
  preguntaAlSalir: false,
};

const anotar = (como: Salto['como']) => (a: Href | null = null) => void actual.saltos.push({ como, a });
const router = {
  push: anotar('push'),
  navigate: anotar('push'),
  replace: anotar('replace'),
  dismissTo: anotar('dismissTo'),
  back: () => anotar('back')(),
  canGoBack: () => actual.hayAnterior,
  setParams: (nuevos: Record<string, string>) => void Object.assign(actual.params, nuevos),
};

const Nada = () => null;
const pestanasDe = (grupo: string) =>
  archivos.filter((a) => a.pestana && a.grupo === grupo).map((a) => a.partes[0]);
function Pila() {
  const { pestanas: Pestanas, pantalla } = actual;
  return Pestanas ? <Pestanas /> : <>{pantalla}</>;
}
function Fichas({ tabBar }: { tabBar?: (p: unknown) => ReactNode }) {
  return (
    <>
      {actual.pantalla}
      {tabBar?.({
        state: {
          index: 0,
          // La que se ve va de primera; las demás del mismo grupo también existen.
          routes: [actual.nombre, ...pestanasDe(actual.grupo).filter((n) => n !== actual.nombre)].map((n) => ({ name: n, key: n })),
        },
        navigateToTab: (n: string) => router.push(`/${n}`),
      })}
    </>
  );
}
function Redirect({ href }: { href: Href }) {
  useEffect(() => anotar('redirect')(href), [href]);
  return <Text>{`redirige:${JSON.stringify(href)}`}</Text>;
}
export const routerDePrueba = {
  router,
  useRouter: () => router,
  useLocalSearchParams: () => actual.params,
  useGlobalSearchParams: () => actual.params,
  // Como al llegar a la pantalla: corre una vez.
  useFocusEffect: (alLlegar: () => void | (() => void)) => useEffect(alLlegar, [alLlegar]),
  useIsFocused: () => true,
  /** Como en la app: devuelve cómo quitar la protección (después de crear, por ejemplo). */
  usePreventRemove: (activo: boolean) => {
    actual.preguntaAlSalir = activo;
    return () => void (actual.preguntaAlSalir = false);
  },
  useNavigation: () => ({ addListener: () => () => undefined, dispatch: () => undefined, setOptions: () => undefined }),
  usePathname: () => actual.camino,
  useSegments: () => [],
  Redirect,
  Link: ({ children, href }: { children: ReactNode; href: Href }) => (
    <Text accessibilityRole="link" onPress={() => router.push(href)}>
      {children}
    </Text>
  ),
  Stack: Object.assign(Pila, { Screen: Nada, Protected: Nada }),
  Tabs: Object.assign(Fichas, { Screen: Nada }),
};
