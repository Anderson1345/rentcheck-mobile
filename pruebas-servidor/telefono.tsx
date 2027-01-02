// Un teléfono con una sola persona: su sesión, su memoria de consultas y la pantalla abierta, con los layouts de verdad.
// Dos personas son dos teléfonos; el cliente de la API es uno solo, así que habla el último que se usó (`usar`).
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import type { ComponentType } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { establecerManejador401, establecerProveedorToken } from '../src/api/cliente';
import type { RespuestaAutenticacion } from '../src/api/auth';
import { conexionDeLaApp } from '../src/api/conexion';
import { crearClienteDeConsultas } from '../src/consultas/cliente-consultas';
import { alTerminarLaPrueba } from '../src/pruebas/limpieza';
import { cambiar, campoDe, escribirEn, hayBoton, pulsar, respuestaDe, textosDe } from '../src/pruebas/pantallas';
import { crearControladorSesion } from '../src/sesion/controlador';
import { SesionProvider } from '../src/sesion/SesionProvider';
import type { DatosSesion, RolSesion } from '../src/sesion/tipos';
import { actual, type Href, resolver, type Salto } from './navegador';
import { type Peticion, red } from './red';

let hablando: Telefono | null = null;

/** Deja pasar tiempo de verdad con la pantalla abierta. */
export const pasar = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

export class Telefono {
  readonly cliente: QueryClient = crearClienteDeConsultas();
  readonly controlador = crearControladorSesion({
    almacen: {
      guardar: async (d) => void (this.guardada = d),
      leer: async () => this.guardada,
      borrar: async () => void (this.guardada = null),
    },
    limpiarCache: () => this.cliente.clear(),
  });
  guardada: DatosSesion | null = null;
  raiz: ReactTestRenderer | null = null;
  /** Lo que pidió la pantalla abierta desde que se abrió. */
  peticiones: Peticion[] = [];

  get rol(): RolSesion | 'anonimo' {
    const { estado } = this.controlador.obtener();
    return estado === 'cargando' ? 'anonimo' : estado;
  }

  /** Lo que se pida desde ahora sale con la sesión de este teléfono. */
  usar(): this {
    if (hablando !== this) hablando?.cerrar();
    hablando = this;
    establecerProveedorToken(() => this.controlador.obtenerToken());
    establecerManejador401((token) => this.controlador.alRecibir401(token));
    return this;
  }

  async entrarCon(respuesta: RespuestaAutenticacion) {
    this.usar();
    await this.controlador.iniciarSesion(respuesta);
  }

  /** Lo que da una función de src/api con la sesión de este teléfono. */
  async pide<T>(funcion: () => Promise<T>): Promise<T> {
    this.usar();
    return funcion();
  }

  cerrar() {
    const raiz = this.raiz;
    this.raiz = null;
    if (raiz) act(() => raiz.unmount());
  }

  /** Abre una dirección como el teléfono. `deCero`: sin nada en memoria, como al abrir la app. */
  async abrir(href: Href, { deCero = false, hayAnterior = true, calma = true } = {}): Promise<this> {
    this.usar();
    this.cerrar();
    if (deCero) this.cliente.clear();
    if (this.controlador.obtener().estado === 'cargando') await this.controlador.arrancar();
    const destino = resolver(this.rol, href);
    const Pantalla = jest.requireActual<{ default: ComponentType }>(destino.archivo).default;
    const Grupo = jest.requireActual<{ default: ComponentType }>(`../app/${destino.grupo}/_layout`).default;
    Object.assign(actual, {
      pantalla: <Pantalla />,
      pestanas: destino.pestana
        ? jest.requireActual<{ default: ComponentType }>(`../app/${destino.grupo}/(pestanas)/_layout`).default
        : null,
      nombre: destino.partes.at(-1) ?? 'index',
      grupo: destino.grupo,
      camino: `/${destino.partes.map((p) => (p.startsWith('[') ? destino.params[p.slice(1, -1)] : p)).join('/')}`,
      params: destino.params,
      saltos: [],
      hayAnterior,
      preguntaAlSalir: false,
    });
    conexionDeLaApp.respondio();
    const desde = red.peticiones.length;
    await act(async () => {
      this.raiz = create(
        <QueryClientProvider client={this.cliente}>
          <SesionProvider controlador={this.controlador}>
            <Grupo />
          </SesionProvider>
        </QueryClientProvider>,
      );
    });
    alTerminarLaPrueba(() => {
      this.cerrar();
      this.cliente.clear();
    });
    if (calma) await this.calma();
    this.peticiones = red.peticiones.slice(desde);
    return this;
  }

  /** Espera a que no quede nada en camino. */
  async calma(maximo = 60_000) {
    const limite = performance.now() + maximo;
    for (let quietas = 0; quietas < 3; ) {
      await pasar(12);
      const quieta = !red.ocupada() && this.cliente.isFetching() === 0 && this.cliente.isMutating() === 0;
      quietas = quieta ? quietas + 1 : 0;
      if (performance.now() > limite) throw new Error(`Sigue pidiendo: ${red.lineas().slice(-5).join(', ')}`);
    }
  }

  private get arbol(): ReactTestRenderer {
    if (!this.raiz) throw new Error('No hay ninguna pantalla abierta');
    return this.raiz;
  }
  textos = () => textosDe(this.arbol).filter(Boolean);
  /** Todo lo que se lee, en un solo texto. */
  dice = () => this.textos().join(' | ');
  hayBoton = (titulo: string) => hayBoton(this.arbol, titulo);
  hayCampo = (etiqueta: string) => campoDe(this.arbol, etiqueta) !== undefined;
  valorDe = (etiqueta: string) => campoDe(this.arbol, etiqueta)?.props.value as string | undefined;
  respuestaDe = (pregunta: string) => respuestaDe(this.arbol, pregunta);

  /** Un botón, una fila o una opción por lo que dice, o por su testID. */
  async tocar(que: string) {
    const nodo = this.porId(que);
    if (nodo) await act(async () => void (nodo.props.onPress ?? nodo.props.onElegir)());
    else if (this.hayTocable(que)) await pulsar(this.arbol, que);
    else if (this.opcion(que)) await act(async () => void this.opcion(que)?.props.onPress());
    else throw new Error(`No se puede tocar «${que}» en: ${this.dice()}`);
    await this.calma();
  }
  async cambiar(pregunta: string) {
    await cambiar(this.arbol, pregunta);
    await this.calma();
  }
  async escribir(etiqueta: string, texto: string) {
    if (!this.hayCampo(etiqueta)) throw new Error(`No hay un campo «${etiqueta}» en: ${this.dice()}`);
    await escribirEn(this.arbol, etiqueta, texto);
    await this.calma();
  }
  porId = (testID: string): ReactTestInstance | undefined =>
    this.arbol.root.findAll(
      (n) => n.props.testID === testID && typeof (n.props.onPress ?? n.props.onElegir) === 'function',
    )[0];
  /** Un círculo, una casilla, un interruptor o una opción de una barra, por su etiqueta o por lo que dice. */
  opcion = (que: string): ReactTestInstance | undefined => {
    const todas = this.arbol.root.findAll(
      (n) => /^(radio|checkbox|switch|tab)$/.test(n.props.accessibilityRole) && typeof n.props.onPress === 'function',
    );
    return (
      todas.find((n) => n.props.accessibilityLabel === que) ??
      todas.find((n) => n.findAll((h) => h.props.children === que).length > 0)
    );
  };
  private hayTocable = (que: string) =>
    this.hayBoton(que) ||
    this.arbol.root.findAll(
      (n) => /^(button|link)$/.test(n.props.accessibilityRole) && n.props.accessibilityLabel === que,
    ).length > 0;

  /** A dónde llevó el último toque. */
  get salto(): Salto | undefined {
    return actual.saltos.at(-1);
  }
  /** Abre la pantalla a la que llevó. */
  async seguir() {
    if (!this.salto?.a) throw new Error(`Ese toque no llevó a ninguna parte: ${this.dice()}`);
    return this.abrir(this.salto.a);
  }
}
