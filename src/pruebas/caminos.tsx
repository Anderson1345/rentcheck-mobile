// Caminos enteros: cada paso abre la pantalla a la que llevó el anterior, con las dos personas turnándose. Los jest.mock
// (expo-router, api/cliente) van en cada prueba.
import type { ComponentType } from 'react';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import type { DatosSesion, RolSesion } from '../sesion/tipos';
import { crearToken } from './crearToken';
import { navegacion } from './navegacion';
import { renderizarPantalla, textosDe } from './pantallas';

export type Rutas = Record<string, [RolSesion, ComponentType]>;

const sesionDe = (rol: RolSesion): DatosSesion => ({
  token: crearToken({ id: rol, exp: 4_102_444_800 }),
  rol,
  usuario: { id: rol, nombre: 'Quien Mira', correo: 'mira@ejemplo.com' },
});

export function caminos(rutas: Rutas) {
  let abierta: ReactTestRenderer | null = null;
  const vuelta = (ms: number) =>
    act(async () => void (await new Promise((r) => setTimeout(r, ms))));
  /** Una pantalla puede pedir algo cuando le llega lo anterior, y cada paso solo sale al cerrar la vuelta: van varias. */
  const espera = async (ms = 10) => {
    await vuelta(ms);
    for (let i = 0; i < 4; i += 1) await vuelta(2);
  };

  async function cerrar() {
    const anterior = abierta;
    abierta = null;
    if (anterior) await act(async () => anterior.unmount());
  }

  /** Abre una ruta como lo haría el teléfono: cierra la que estaba y monta la que corresponde, con sus parámetros. */
  async function abrir(ruta: unknown): Promise<ReactTestRenderer> {
    const { pathname, params = {} } =
      typeof ruta === 'string' ? { pathname: ruta } : (ruta as { pathname: string; params?: object });
    const destino = rutas[pathname];
    if (!destino) throw new Error(`Ningún paso abre ${pathname}`);
    await cerrar();
    navegacion.reiniciar(params as Record<string, string>);
    const [rol, Pantalla] = destino;
    const { raiz } = await renderizarPantalla(
      rol === 'inquilino' ? (
        <ContratoSeleccionadoProvider>
          <Pantalla />
        </ContratoSeleccionadoProvider>
      ) : (
        <Pantalla />
      ),
      sesionDe(rol),
    );
    await espera();
    abierta = raiz;
    return raiz;
  }

  /** Sigue a donde llevó el último toque. */
  const seguir = () => abrir((navegacion.push.mock.lastCall ?? navegacion.replace.mock.lastCall)?.[0]);
  const textos = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
  const nodo = (raiz: ReactTestRenderer, testID: string, prop: string) =>
    raiz.root.findAll((n) => n.props.testID === testID && typeof n.props[prop] === 'function')[0];
  async function tocar(raiz: ReactTestRenderer, testID: string) {
    const boton = nodo(raiz, testID, 'onPress') ?? nodo(raiz, testID, 'onElegir');
    if (!boton) throw new Error(`No está «${testID}» en: ${textos(raiz)}`);
    await act(async () => (boton.props.onPress ?? boton.props.onElegir)());
    await espera();
  }
  return { abrir, seguir, nodo, tocar, textos, cerrar, espera };
}
