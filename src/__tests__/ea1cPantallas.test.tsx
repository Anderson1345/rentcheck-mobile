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
const { readdirSync, readFileSync } = jest.requireActual<{
  readdirSync(ruta: string, opciones: { recursive: true }): string[];
  readFileSync(ruta: string, como: 'utf8'): string;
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

/** Las del portal que todavía no llega su fase de EA3 (P7 quita esto). */
const porHacer = (ruta: string) =>
  readFileSync(`${__dirname}/../../app/${ruta}`, 'utf8').startsWith('// Por hacer:');

const PANTALLAS = readdirSync(`${__dirname}/../../app`, { recursive: true })
  .map((ruta) => ruta.replace(/\\/g, '/'))
  .filter((ruta) => /^\((arrendador|inquilino)\)\/.*\.tsx$/.test(ruta) && !ruta.endsWith('_layout.tsx') && !porHacer(ruta))
  .map((ruta) => ruta.replace(/\.tsx$/, ''))
  .sort();

/** El chat no carga nada al abrir: se puede escribir, y lo que espera es la respuesta. La otra solo lleva a Corregir. */
const NADA_QUE_CARGAR = [
  '(arrendador)/asistente-arrendador',
  '(inquilino)/asistente',
  '(arrendador)/contrato/[id]/corregir-inquilino',
];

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
  periodo: '2026-09',
  momento: 'pagos',
  accion: 'subir',
};

/** Con su mes, un enlace viejo va derecho a esa pantalla: aquí se abre sin él, que es cuando pregunta. */
const SIN_MES = /\/(al-dia|cierre)$/;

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

function abrir(ruta: string) {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${ruta}`).default;
  const rol = ruta.startsWith('(arrendador)') ? 'arrendador' : 'inquilino';
  return abrirApp({
    rol,
    grupo: rol === 'arrendador' ? LayoutArrendador : LayoutInquilino,
    nombre: ruta.replace(/^\([a-z]+\)\//, ''),
    pantalla: <Pantalla />,
    params: SIN_MES.test(ruta) ? { id: PARAMS.id } : PARAMS,
  });
}

it.each(PANTALLAS)('%s', async (ruta) => {
  const { raiz } = await abrir(ruta);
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

it.each(PANTALLAS)('sin internet: %s', async (ruta) => {
  borde.caer('sin-red');
  const { raiz } = await abrir(ruta);
  const sinInternet = () => ({
    ...que(raiz),
    sinInternet: textosDe(raiz).filter((t) => t.startsWith('Parece que no tienes internet')).length,
  });
  const uno = NADA_QUE_CARGAR.includes(ruta) ? 0 : 1;
  const unaVez = { sinInternet: uno, botones: uno, conectando: 0, errores: 0 };
  await pasar(14);
  expect(sinInternet()).toMatchObject(unaVez);
  await pasar(120);
  expect(sinInternet()).toEqual({ ...unaVez, cargando: 0 });
});
