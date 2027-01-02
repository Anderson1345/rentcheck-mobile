// EA3: como ea1cPantallas.test.tsx, para las pantallas públicas: abiertas sin sesión y con las dos, con el servidor dormido y
// sin internet. Un solo mensaje, un solo «Probar otra vez» y nada cargando para siempre. Salen de app/(portal): una nueva
// entra sola.
import type { ComponentType } from 'react';
import type { ReactTestRenderer } from 'react-test-renderer';

import LayoutPortal from '../../app/(portal)/_layout';
import { reiniciarBusqueda } from '../portal/busqueda';
import { abrirApp, pasar } from '../pruebas/app';
import { borde } from '../pruebas/borde';
import { textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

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
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

const GRUPO = `${__dirname}/../../app/(portal)`;
/** Las que todavía no llega su fase. */
const porHacer = (ruta: string) => readFileSync(`${GRUPO}/${ruta}`, 'utf8').startsWith('// Por hacer:');
const PANTALLAS = readdirSync(GRUPO, { recursive: true })
  .map((ruta) => ruta.replace(/\\/g, '/'))
  .filter((ruta) => ruta.endsWith('.tsx') && !ruta.endsWith('_layout.tsx') && !porHacer(ruta))
  .map((ruta) => ruta.replace(/\.tsx$/, ''))
  .sort();

/**
 * Se pueden usar sin esperar a nadie (los barrios de los filtros cargan aparte): lo suyo sigue a la vista y la conexión, si se
 * dice, va en la barra de arriba.
 */
const SE_USAN_IGUAL: Record<string, string> = {
  avisame: '¿Cómo te avisamos?',
  decirlo: 'Dilo con tus palabras',
  filtros: '¿Qué buscas?',
};
/** Con la cuenta de quien arrienda no cargan nada: dicen de una vez que son para quien busca. */
const SOLO_QUIEN_BUSCA = ['anuncio/[codigo]/preguntar'];
const PARAMS = { codigo: 'K7M2QX9A', a: 'K7M2QX9A', b: 'OTRO2222' };

const que = (raiz: ReactTestRenderer) => {
  const textos = textosDe(raiz);
  const veces = (patron: RegExp) => textos.filter((t) => patron.test(t)).length;
  return {
    conectando: veces(/^Estamos conectando/),
    sinInternet: veces(/^Parece que no tienes internet/),
    botones: veces(/^Probar otra vez/),
    errores: veces(/Demasiados intentos|^Reintentar|Ocurrió un error|No hay conexión|tuvo un problema/),
    cargando: raiz.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Cargando').length,
  };
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  reiniciarBusqueda();
  borde.reiniciar();
});
afterEach(() => jest.useRealTimers());

const abrir = (ruta: string, rol?: RolSesion) => {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/(portal)/${ruta}`).default;
  return abrirApp({ rol, grupo: LayoutPortal, pantalla: <Pantalla />, params: PARAMS });
};
const QUIENES: [string, RolSesion | undefined][] = [
  ['sin sesión', undefined],
  ['quien busca', 'inquilino'],
  ['quien arrienda', 'arrendador'],
];

it('encuentra las pantallas', () => expect(PANTALLAS.length).toBeGreaterThanOrEqual(8));

describe.each(QUIENES)('%s', (_quien, rol) => {
  const revisar = (ruta: string, raiz: ReactTestRenderer, { dice, boton }: { dice: 'conectando' | 'sinInternet' | null; boton: boolean }) => {
    const { conectando, sinInternet, botones, errores } = que(raiz);
    const mensajes = conectando + sinInternet;
    if (rol === 'arrendador' && SOLO_QUIEN_BUSCA.includes(ruta)) {
      expect(textosDe(raiz)).toContain('Es para quien busca arriendo');
      expect({ mensajes, botones, errores }).toEqual({ mensajes: 0, botones: 0, errores: 0 });
      return;
    }
    if (ruta in SE_USAN_IGUAL) {
      if (rol !== 'arrendador' || ruta === 'filtros') expect(textosDe(raiz)).toContain(SE_USAN_IGUAL[ruta]);
      expect({ unoSolo: mensajes <= 1 && botones <= 1, errores }).toEqual({ unoSolo: true, errores: 0 });
      return;
    }
    expect({ errores, botones, conectando, sinInternet }).toEqual({
      errores: 0,
      botones: boton ? 1 : 0,
      conectando: dice === 'conectando' ? 1 : 0,
      sinInternet: dice === 'sinInternet' ? 1 : 0,
    });
  };

  it.each(PANTALLAS)('%s con el servidor dormido', async (ruta) => {
    borde.caer(429);
    const { raiz } = await abrir(ruta, rol);
    await pasar(5);
    revisar(ruta, raiz, { dice: 'conectando', boton: false });
    await pasar(125);
    revisar(ruta, raiz, { dice: null, boton: true });
    expect(que(raiz).cargando).toBe(0);
  });

  it.each(PANTALLAS)('%s sin internet', async (ruta) => {
    borde.caer('sin-red');
    const { raiz } = await abrir(ruta, rol);
    await pasar(14);
    revisar(ruta, raiz, { dice: 'sinInternet', boton: true });
    await pasar(120);
    revisar(ruta, raiz, { dice: 'sinInternet', boton: true });
    expect(que(raiz).cargando).toBe(0);
  });
});
