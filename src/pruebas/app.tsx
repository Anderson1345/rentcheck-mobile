// Una pantalla dentro de los layouts reales de su rol, con el cliente de la API y las consultas de verdad, contra el
// borde de mentira (borde.ts). En cada prueba van los jest.mock de expo-router y del cargador nativo (ver ea1c*.test).
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { despertarAlAbrir } from '../api/alAbrir';
import { establecerManejador401, establecerProveedorToken } from '../api/cliente';
import { conexionDeLaApp } from '../api/conexion';
import { crearClienteDeConsultas } from '../consultas/cliente-consultas';
import { crearControladorSesion } from '../sesion/controlador';
import { SesionProvider } from '../sesion/SesionProvider';
import type { DatosSesion, RolSesion } from '../sesion/tipos';
import { borde } from './borde';
import { crearToken } from './crearToken';
import { alTerminarLaPrueba } from './limpieza';
import { navegacion, routerFalso } from './navegacion';

/** Lo que hay dentro de cada navegador: el grupo (Stack) abre las pestañas (Tabs) o una pantalla suelta. */
let enPila: ReactNode = null;
let enPestanas: ReactNode = null;
let pestana = '';

const Nada = () => null;
export const routerConLayouts = {
  ...routerFalso,
  Stack: Object.assign(() => <>{enPila}</>, { Screen: Nada, Protected: Nada }),
  Tabs: Object.assign(
    ({ tabBar }: { tabBar: (p: unknown) => ReactNode }) => (
      <>
        {enPestanas}
        {tabBar({
          state: { index: 0, routes: [{ name: pestana, key: pestana }] },
          navigateToTab: () => undefined,
        })}
      </>
    ),
    { Screen: Nada },
  ),
};

export const pasar = (segundos: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(segundos * 1000);
  });

export const sesionDe = (rol: RolSesion): DatosSesion => ({
  token: crearToken({ [rol === 'inquilino' ? 'inquilinoId' : 'id']: rol, exp: 4_102_444_800 }),
  rol,
  usuario: { id: rol, nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
});

export interface Destino {
  /** Sin él, la pantalla se abre sin sesión. */
  rol?: RolSesion;
  /** El layout del grupo del rol y, si es una pestaña, el de las pestañas. */
  grupo?: React.ComponentType;
  pestanas?: React.ComponentType;
  nombre?: string;
  pantalla: ReactNode;
  params?: Record<string, string>;
}

export interface AppAbierta {
  raiz: ReactTestRenderer;
  cliente: QueryClient;
  controlador: ReturnType<typeof crearControladorSesion>;
  /** Otra pantalla, con la misma sesión y la misma memoria de consultas. */
  ir: (destino: Omit<Destino, 'rol'>) => Promise<void>;
}

/**
 * Con temporizadores falsos ya puestos (`jest.useFakeTimers`). No deja correr el tiempo: eso lo hace la prueba. La app
 * se abre sin saber del servidor, como en el teléfono; `despierto`: le acaba de contestar.
 */
export async function abrirApp(destino: Destino, { despierto = false } = {}): Promise<AppAbierta> {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.prueba.test';
  const fetchReal = globalThis.fetch;
  globalThis.fetch = borde.fetch as typeof fetch;
  const guardada = destino.rol ? sesionDe(destino.rol) : null;
  const cliente = crearClienteDeConsultas();
  const controlador = crearControladorSesion({
    almacen: { guardar: async () => undefined, leer: async () => guardada, borrar: async () => undefined },
    limpiarCache: () => cliente.clear(),
  });
  establecerProveedorToken(() => controlador.obtenerToken());
  establecerManejador401((token) => controlador.alRecibir401(token));
  alTerminarLaPrueba(async () => {
    cliente.clear();
    // Lo que quedó en camino termina aquí: el cliente de la API es uno solo y su fila pasa de una prueba a otra.
    borde.despertar().soltar();
    await jest.advanceTimersByTimeAsync(180_000);
    establecerProveedorToken(() => null);
    globalThis.fetch = fetchReal;
  });
  if (despierto) conexionDeLaApp.respondio();
  else conexionDeLaApp.perdida();
  despertarAlAbrir();
  await controlador.arrancar();

  const arbol = ({ grupo: Grupo, pestanas: Pestanas, nombre = '', pantalla, params }: Omit<Destino, 'rol'>) => {
    navegacion.reiniciar(params ?? {});
    pestana = nombre;
    enPestanas = pantalla;
    enPila = Pestanas ? <Pestanas key={nombre} /> : pantalla;
    return (
      <QueryClientProvider client={cliente}>
        <SesionProvider controlador={controlador}>{Grupo ? <Grupo key={nombre} /> : pantalla}</SesionProvider>
      </QueryClientProvider>
    );
  };
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(arbol(destino));
  });
  return {
    raiz,
    cliente,
    controlador,
    ir: async (otro) => {
      await act(async () => raiz.update(arbol(otro)));
    },
  };
}
