// Manda lo que está por salir de una conversación, de a uno y en orden. Sigue aunque la persona salga del chat. Si uno falla,
// los de atrás esperan con él: nunca llega el segundo antes que el primero.
import { ErrorApi, pudoLlegar } from '../api/cliente';
import { escribirMensaje, type Mensaje, type RolDeConversacion } from '../api/conversaciones';
import { esCodigo } from '../api/errores';
import { agregarPorEnviar, cambiarPorEnviar, generacionDeCharlas, leerEnEspera, ponerSoloLeer, quitarPorEnviar } from './memoria';

/** La misma clave sigue en proceso: se espera y se repite, unas pocas veces. */
const ESPERA_EN_PROCESO_MS = 2_000;
const VECES_EN_PROCESO = 5;
const esperar = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

export interface AlEnviar {
  /** Cada uno que el servidor recibió. */
  alLlegar: (mensaje: Mensaje) => void;
  /** Ya no queda ninguno en camino, o el servidor dijo algo que hay que mirar. */
  alTerminar: () => void;
}

/** Cuál se está mandando, por conversación y por sesión. */
const enCamino = new Set<string>();

async function escribir(rol: RolDeConversacion, id: string, texto: string, clave: string): Promise<Mensaje> {
  for (let vez = 1; ; vez += 1) {
    try {
      return await escribirMensaje(rol, id, texto, clave);
    } catch (falla) {
      if (!esCodigo(falla, 'SOLICITUD_EN_PROCESO') || vez >= VECES_EN_PROCESO) throw falla;
      await esperar(ESPERA_EN_PROCESO_MS);
    }
  }
}

/** El servidor lo leyó y dijo que no. Lo demás (muchos seguidos, un tropiezo suyo o la red) se puede volver a intentar. */
const esDefinitivo = (falla: unknown): boolean =>
  falla instanceof ErrorApi &&
  falla.status >= 400 &&
  falla.status < 500 &&
  falla.status !== 429 &&
  falla.status !== 401 &&
  !esCodigo(falla, 'SOLICITUD_EN_PROCESO');

async function mandarEnOrden(rol: RolDeConversacion, id: string, { alLlegar, alTerminar }: AlEnviar): Promise<void> {
  const generacion = generacionDeCharlas();
  const llave = `${generacion}|${rol}|${id}`;
  if (enCamino.has(llave)) return;
  enCamino.add(llave);
  let hizoAlgo = false;
  try {
    for (;;) {
      const sigue = leerEnEspera(rol, id).porEnviar.find((m) => m.estado !== 'rechazado');
      if (!sigue || sigue.estado !== 'enviando') return;
      const { clave, texto } = sigue;
      cambiarPorEnviar(rol, id, (m) => (m.clave === clave ? { salio: true } : {}));
      hizoAlgo = true;
      try {
        const mensaje = await escribir(rol, id, texto, clave);
        // Cerró la sesión mientras tanto: ya no es de quien está mirando.
        if (generacion !== generacionDeCharlas()) return;
        alLlegar(mensaje);
        quitarPorEnviar(rol, id, clave);
      } catch (falla) {
        if (generacion !== generacionDeCharlas()) return;
        const yaNo = esCodigo(falla, 'NO_PUEDES_ESCRIBIR');
        if (yaNo) ponerSoloLeer(rol, id, true);
        if (yaNo || !esDefinitivo(falla)) {
          const incierto = pudoLlegar(falla);
          cambiarPorEnviar(rol, id, (m) =>
            m.estado === 'enviando' ? { estado: yaNo ? 'rechazado' : 'fallo', incierto: incierto && m.clave === clave } : {},
          );
          return;
        }
        cambiarPorEnviar(rol, id, (m) => (m.clave === clave ? { estado: 'rechazado' } : {}));
      }
    }
  } finally {
    enCamino.delete(llave);
    if (hizoAlgo && generacion === generacionDeCharlas()) alTerminar();
  }
}

/** Uno nuevo. Si había otros sin salir, salen primero. */
export function mandarMensaje(rol: RolDeConversacion, id: string, texto: string, al: AlEnviar): void {
  agregarPorEnviar(rol, id, texto.trim(), Date.now());
  reintentarMensajes(rol, id, al);
}
/** Los que no salieron, con la misma clave de cada uno. */
export function reintentarMensajes(rol: RolDeConversacion, id: string, al: AlEnviar): void {
  cambiarPorEnviar(rol, id, (m) => (m.estado === 'fallo' ? { estado: 'enviando' } : {}));
  void mandarEnOrden(rol, id, al);
}
