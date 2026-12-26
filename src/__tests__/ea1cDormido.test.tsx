// EA1C C1: abrir la app con el servidor dormido, en los dos roles. Las pantallas, los layouts, el cliente de la API y
// las consultas son los reales; el borde de Render es de mentira (src/pruebas/borde.ts).
import type { ReactTestRenderer } from 'react-test-renderer';

import { abrirApp, pasar } from '../pruebas/app';
import { borde } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { DESTINOS } from '../pruebas/destinos';
import { textosDe } from '../pruebas/pantallas';

jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

jest.setTimeout(60_000);

const CONECTANDO = 'Estamos conectando';
const veces = (raiz: ReactTestRenderer, texto: string) =>
  textosDe(raiz).filter((t) => t.startsWith(texto)).length;
const errores = (raiz: ReactTestRenderer) =>
  textosDe(raiz).filter((t) =>
    /Demasiados intentos|Reintentar|Ocurrió un error|No hay conexión|tuvo un problema/.test(t),
  );
const esqueletos = (raiz: ReactTestRenderer) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Cargando');

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  borde.reiniciar();
  llenar(borde);
});
afterEach(() => jest.useRealTimers());

describe.each(Object.entries(DESTINOS))('%s con el servidor dormido', (_nombre, destino) => {
  it('un solo «Estamos conectando», y carga sola al despertar', async () => {
    borde.tropezar(429, 429, 429, 502);
    const { raiz } = await abrirApp(destino);
    await pasar(3);
    expect({ mensajes: veces(raiz, CONECTANDO), errores: errores(raiz) }).toEqual({
      mensajes: 1,
      errores: [],
    });
    await pasar(60);
    expect(textosDe(raiz)).toContain(destino.cargada);
    expect({ mensajes: veces(raiz, CONECTANDO), errores: errores(raiz) }).toEqual({
      mensajes: 0,
      errores: [],
    });
    expect(esqueletos(raiz)).toHaveLength(0);
  });
});

describe('«Avisos al celular»', () => {
  it.each([
    ['arrendador', DESTINOS.avisosArrendador],
    ['inquilino', DESTINOS.avisosInquilino],
  ])('%s: si nadie contesta no se queda en esqueleto', async (_rol, destino) => {
    borde.caer('cuelga');
    const { raiz } = await abrirApp(destino);
    await pasar(10);
    expect({ esqueletos: esqueletos(raiz).length, mensajes: veces(raiz, CONECTANDO) }).toEqual({
      esqueletos: 0,
      mensajes: 1,
    });
  });
});
