// EA3 P1: con el Expo Router REAL, después de publicar hacia atrás queda la unidad (no lo que falta ni la vista previa), y
// quitar el anuncio vuelve a él.
import { useEffect } from 'react';
import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';

import { ExpoRoot, router, Stack, useLocalSearchParams, usePathname } from 'expo-router';

import { rutaUnidad } from '../componentes/v6/inmuebles/puertas';
import { rutaMiAnuncio, rutaPublicar } from '../portal/rutas';

jest.mock('expo-linking', () => ({
  ...jest.requireActual('expo-linking'),
  createURL: (path: string) => `yourscheme://${path}`,
  resolveScheme: () => 'yourscheme',
  addEventListener: () => ({ remove: () => undefined }),
}));

const sonda = { ruta: '' };
function Raiz() {
  const ruta = usePathname();
  useEffect(() => {
    sonda.ruta = ruta;
  }, [ruta]);
  return <Stack screenOptions={{ headerShown: false }} />;
}
function Pantalla() {
  return <Text>{JSON.stringify(useLocalSearchParams())}</Text>;
}
const UNIDAD = 'inmueble/[id]/unidad/[unidadId]';
const rutas: Record<string, () => React.JSX.Element> = {
  _layout: Raiz,
  inmuebles: Pantalla,
  [UNIDAD]: Pantalla,
  [`${UNIDAD}/publicar`]: Pantalla,
  [`${UNIDAD}/vista-previa`]: Pantalla,
  'mi-anuncio/[id]/index': Pantalla,
  'mi-anuncio/[id]/publicado': Pantalla,
  'mi-anuncio/[id]/quitar': Pantalla,
};
const contexto = Object.assign(
  (id: string) => ({ default: rutas[id.replace(/^\.\//, '').replace(/\.\w*$/, '')] }),
  { keys: () => Object.keys(rutas).map((k) => `./${k}.js`), resolve: (k: string) => k, id: '0' },
);
const hacer = (f: () => void) => act(async () => f());
async function montar(url: string) {
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  await act(async () => void create(<ExpoRoot context={contexto as never} location={url} />));
}
/** Lo mismo que hace «así lo verán» al publicar. */
const alPublicar = () =>
  hacer(() => {
    router.dismissTo(rutaUnidad('i1', 'u1'));
    router.push(rutaMiAnuncio('a1', 'publicado'));
  });

it('desde la unidad, pasando por lo que falta', async () => {
  await montar('/inmuebles');
  await hacer(() => router.push(rutaUnidad('i1', 'u1')));
  await hacer(() => router.push(rutaPublicar('i1', 'u1', 'faltan')));
  await hacer(() => router.push(rutaPublicar('i1', 'u1', 'previa')));
  expect(sonda.ruta).toBe('/inmueble/i1/unidad/u1/vista-previa');
  await alPublicar();
  expect(sonda.ruta).toBe('/mi-anuncio/a1/publicado');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/inmueble/i1/unidad/u1');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/inmuebles');
});

it('desde un aviso, sin la unidad detrás', async () => {
  await montar('/inmueble/i1/unidad/u1/vista-previa');
  await alPublicar();
  expect(sonda.ruta).toBe('/mi-anuncio/a1/publicado');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/inmueble/i1/unidad/u1');
});

it('si faltaba algo, se vuelve a esa misma lista y no a otra encima', async () => {
  await montar('/inmuebles');
  await hacer(() => router.push(rutaUnidad('i1', 'u1')));
  await hacer(() => router.push(rutaPublicar('i1', 'u1', 'faltan')));
  await hacer(() => router.push(rutaPublicar('i1', 'u1', 'previa')));
  await hacer(() => router.dismissTo(rutaPublicar('i1', 'u1', 'faltan')));
  expect(sonda.ruta).toBe('/inmueble/i1/unidad/u1/publicar');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/inmueble/i1/unidad/u1');
});

it('al quitarlo se vuelve a Mi anuncio, que ya dice que se cerró', async () => {
  await montar('/inmuebles');
  await hacer(() => router.push(rutaMiAnuncio('a1')));
  await hacer(() => router.push(rutaMiAnuncio('a1', 'quitar')));
  await hacer(() => router.dismissTo(rutaMiAnuncio('a1')));
  expect(sonda.ruta).toBe('/mi-anuncio/a1');
  await hacer(() => router.back());
  expect(sonda.ruta).toBe('/inmuebles');
});
