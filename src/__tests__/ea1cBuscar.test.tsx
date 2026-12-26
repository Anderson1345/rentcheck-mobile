// EA1-C C3: «¿Qué quieres hacer?» encuentra personas, lugares y acciones con lo que ya está en el celular, sin internet y
// con la IA apagada; «¿De quién?» pregunta solo si hay de quién escoger.
import type { ComponentType } from 'react';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import DeQuien from '../../app/(arrendador)/de-quien';
import QueHacer from '../../app/(arrendador)/que-hacer';
import { abrirApp, pasar } from '../pruebas/app';
import { borde } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { DESTINOS } from '../pruebas/destinos';
import { textosDe } from '../pruebas/pantallas';

const mockPush = jest.fn();
const mockRedirigir = jest.fn();
jest.mock('expo-router', () => {
  const real = jest.requireActual('../pruebas/app').routerConLayouts;
  return {
    ...real,
    useRouter: () => ({ ...real.useRouter(), push: mockPush }),
    Redirect: ({ href }: { href: unknown }) => {
      mockRedirigir(href);
      return null;
    },
    usePreventRemove: () => () => undefined,
  };
});
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  borde.reiniciar();
  llenar(borde);
  mockPush.mockReset();
  mockRedirigir.mockReset();
});
afterEach(() => jest.useRealTimers());

const abrir = async (Pantalla: ComponentType, params: Record<string, string> = {}, despierto = true) => {
  const abierta = await abrirApp(
    { rol: 'arrendador', grupo: LayoutArrendador, nombre: 'que-hacer', pantalla: <Pantalla />, params },
    { despierto },
  );
  await pasar(1);
  return abierta;
};
const escribir = (raiz: ReactTestRenderer, texto: string) =>
  act(async () =>
    raiz.root.findAll((n) => typeof n.props.onChangeText === 'function')[0].props.onChangeText(texto),
  );
const conPrefijo = (raiz: ReactTestRenderer, prefijo: string) =>
  raiz.root.findAll(
    (n) => String(n.props.testID ?? '').startsWith(prefijo) && typeof n.props.onPress === 'function',
    { deep: false },
  );
const tocar = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => conPrefijo(raiz, testID)[0].props.onPress());

describe('¿Qué quieres hacer?', () => {
  it('seis puertas, y al escribir una persona se llega a su lugar', async () => {
    const { raiz } = await abrir(QueHacer);
    expect(conPrefijo(raiz, 'puerta-')).toHaveLength(6);
    await escribir(raiz, 'zoe');
    expect(textosDe(raiz)).toContain('Zoe Paz');
    expect(conPrefijo(raiz, 'puerta-')).toHaveLength(0);
    await tocar(raiz, 'hallada-contrato-');
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ pathname: '/inmueble/[id]/unidad/[unidadId]' }),
    );
  });

  it('una acción que necesita saber de quién, pregunta; las demás abren derecho', async () => {
    const { raiz } = await abrir(QueHacer);
    await escribir(raiz, 'aumento');
    await tocar(raiz, 'hallada-subir');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/de-quien', params: { accion: 'subir' } });
    await escribir(raiz, 'edificio nuevo');
    await tocar(raiz, 'hallada-inmueble');
    expect(mockPush).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/inmueble/nuevo' }));
  });

  it('sin internet y sin nada guardado, las acciones se encuentran igual', async () => {
    borde.caer('sin-red');
    const { raiz } = await abrir(QueHacer, {}, false);
    await escribir(raiz, 'sacar');
    expect(textosDe(raiz)).toContain('Terminar el contrato');
    await pasar(130);
    expect(textosDe(raiz)).toContain('Terminar el contrato');
  });

  it('sin internet, con lo que ya se había cargado encuentra a las personas', async () => {
    const { raiz } = await abrir(QueHacer);
    borde.caer('sin-red');
    await pasar(60);
    await escribir(raiz, 'pardo');
    expect(textosDe(raiz)).toContain('Camilo Pardo');
  });
});

describe('¿De quién?', () => {
  it('una cara por persona, y al tocarla abre lo que se iba a hacer', async () => {
    const { raiz } = await abrir(DeQuien, { accion: 'subir' });
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['¿De quién?', 'Subir el arriendo']));
    expect(conPrefijo(raiz, 'cara-').length).toBeGreaterThan(1);
    await tocar(raiz, 'cara-');
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ pathname: '/contrato/[id]/incremento' }),
    );
  });

  it('con una sola persona no pregunta', async () => {
    borde.cuando('GET /contratos', [contratoListaEjemplo({ id: 'c1', unidad_id: 'u1' })]);
    await abrir(DeQuien, { accion: 'subir' });
    expect(mockRedirigir).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/incremento',
      params: { id: 'c1' },
    });
  });

  it('sin nadie a quien cobrarle, lo dice', async () => {
    borde.cuando('GET /contratos', [
      { ...contratoListaEjemplo({ id: 'c1', unidad_id: 'u1' }), estado_pago: 'AL_DIA' },
    ]);
    const { raiz } = await abrir(DeQuien, { accion: 'cobrar' });
    expect(textosDe(raiz)).toContain('Nadie te debe');
  });

  it('una acción que la app no conoce vuelve a «¿Qué quieres hacer?»', async () => {
    await abrir(DeQuien, { accion: 'inventada' });
    expect(mockRedirigir).toHaveBeenLastCalledWith('/que-hacer');
  });
});

it('los destinos del Inicio siguen abriendo despiertos', async () => {
  const { raiz } = await abrirApp(DESTINOS.panel, { despierto: true });
  await pasar(1);
  await tocar(raiz, 'acceso-buscar');
  expect(mockPush).toHaveBeenLastCalledWith('/que-hacer');
});
