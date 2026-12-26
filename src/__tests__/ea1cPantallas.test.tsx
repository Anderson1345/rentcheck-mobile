// EA1C C1: TODAS las pantallas de los dos roles, abiertas con el servidor dormido. A los 5 s, un solo mensaje y ningún
// error; a los 2 minutos sin respuesta, un solo «Probar otra vez» y nada cargando para siempre. Las pantallas salen de la
// carpeta app/: una nueva entra sola.
import type { ComponentType } from 'react';
import type { ReactTestRenderer } from 'react-test-renderer';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import { abrirApp, pasar } from '../pruebas/app';
import { borde } from '../pruebas/borde';
import { textosDe } from '../pruebas/pantallas';

// El proyecto no incluye los tipos de Node: se declara solo lo que esta prueba usa.
declare const __dirname: string;
const { readdirSync } = jest.requireActual<{
  readdirSync(ruta: string, opciones: { recursive: true }): string[];
}>('fs');

jest.mock('expo-router', () => ({
  ...jest.requireActual('../pruebas/app').routerConLayouts,
  usePreventRemove: () => () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-file-system/legacy', () => ({ getInfoAsync: async () => ({ exists: false }) }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

jest.setTimeout(60_000);

const PANTALLAS = readdirSync(`${__dirname}/../../app`, { recursive: true })
  .map((ruta) => ruta.replace(/\\/g, '/'))
  .filter((ruta) => /^\((arrendador|inquilino)\)\/.*\.tsx$/.test(ruta) && !ruta.endsWith('_layout.tsx'))
  .map((ruta) => ruta.replace(/\.tsx$/, ''))
  .sort();

/** El chat no carga nada al abrir: se puede escribir, y lo que espera es la respuesta. */
const NADA_QUE_CARGAR = ['(arrendador)/asistente-arrendador', '(inquilino)/asistente'];

const PARAMS = {
  id: 'c1',
  unidadId: 'u1',
  contratoId: 'c1',
  inmuebleId: 'i1',
  facturaId: 'r1',
  reclamoId: 'x1',
  fotoId: 'f1',
  servicio: 'AGUA',
  mes: '2026-09',
};

const que = (raiz: ReactTestRenderer) => {
  const textos = textosDe(raiz);
  const veces = (patron: RegExp) => textos.filter((t) => patron.test(t)).length;
  return {
    conectando: veces(/^Estamos conectando/),
    botones: veces(/^Probar otra vez/),
    errores: veces(/Demasiados intentos|^Reintentar|Ocurrió un error|No hay conexión|tuvo un problema/),
    cargando: raiz.root.findAll(
      (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Cargando',
    ).length,
  };
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  borde.reiniciar();
  borde.caer(429);
});
afterEach(() => jest.useRealTimers());

it.each(PANTALLAS)('%s', async (ruta) => {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${ruta}`).default;
  const rol = ruta.startsWith('(arrendador)') ? 'arrendador' : 'inquilino';
  const { raiz } = await abrirApp({
    rol,
    grupo: rol === 'arrendador' ? LayoutArrendador : LayoutInquilino,
    nombre: ruta.replace(/^\([a-z]+\)\//, ''),
    pantalla: <Pantalla />,
    params: PARAMS,
  });
  await pasar(5);
  const alConectar = que(raiz);
  await pasar(125);
  const alCansarse = que(raiz);
  const uno = NADA_QUE_CARGAR.includes(ruta) ? 0 : 1;
  expect({ alConectar, alCansarse, textos: textosDe(raiz) }).toMatchObject({
    alConectar: { conectando: uno, botones: 0, errores: 0 },
    alCansarse: { conectando: 0, botones: uno, errores: 0, cargando: 0 },
  });
});
