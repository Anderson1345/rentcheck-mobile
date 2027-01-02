// Lo que la persona escribió en cada conversación y todavía no sale, SOLO en memoria: sigue ahí al salir del chat y volver, y
// nunca va al disco, a una ruta ni a los registros. Se borra con la sesión (sesion/controlador). Sin React y sin API: quién lo
// manda y cuándo lo dice enviar.ts.
import type { Mensaje, RolDeConversacion } from '../api/conversaciones';
import { generarClaveIdempotencia } from '../utilidades/idempotencia';

export interface PorEnviar {
  /** La de Idempotency-Key: nace con el mensaje y es la misma en cada intento. */
  clave: string;
  texto: string;
  /** `rechazado`: el servidor dijo que no y repetirlo no cambia nada. */
  estado: 'enviando' | 'fallo' | 'rechazado';
  /** Ya se intentó: puede haber llegado aunque no se sepa. */
  salio: boolean;
  /** Falló sin respuesta: no se sabe si llegó. Repetirlo no lo manda dos veces. */
  incierto: boolean;
  /** Cuándo lo escribió (ms). */
  en: number;
}
interface EnEspera {
  /** Lo que hay en la caja. */
  escrito: string;
  porEnviar: readonly PorEnviar[];
  /** El servidor dijo que ya no se puede escribir. Puede ser un bloqueo: nunca se dice por qué. */
  soloLeer: boolean;
}

const NADA: EnEspera = { escrito: '', porEnviar: [], soloLeer: false };
let charlas: ReadonlyMap<string, EnEspera> = new Map();
/** Sube al borrar todo: lo que respondan después ya no es de nadie. */
let generacion = 0;
const oyentes = new Set<() => void>();
const llave = (rol: RolDeConversacion, id: string) => `${rol}|${id}`;

export const generacionDeCharlas = (): number => generacion;
export const leerEnEspera = (rol: RolDeConversacion, id: string): EnEspera => charlas.get(llave(rol, id)) ?? NADA;
export function suscribirEnEspera(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => void oyentes.delete(oyente);
}
function cambiar(rol: RolDeConversacion, id: string, cambio: (antes: EnEspera) => Partial<EnEspera>): void {
  const antes = leerEnEspera(rol, id);
  charlas = new Map(charlas).set(llave(rol, id), { ...antes, ...cambio(antes) });
  oyentes.forEach((oyente) => oyente());
}

export const escribirEnCharla = (rol: RolDeConversacion, id: string, escrito: string): void => cambiar(rol, id, () => ({ escrito }));
/** Deja un texto empezado en la caja, para que la persona lo termine y lo mande. Lo que ya hubiera escrito sigue antes. */
export const empezarMensaje = (rol: RolDeConversacion, id: string, texto: string): void =>
  cambiar(rol, id, ({ escrito }) =>
    escrito.trim() === '' ? { escrito: texto } : escrito.includes(texto.trim()) ? {} : { escrito: `${escrito.trimEnd()}\n${texto}` },
  );
export const ponerSoloLeer = (rol: RolDeConversacion, id: string, soloLeer: boolean): void =>
  void (leerEnEspera(rol, id).soloLeer !== soloLeer && cambiar(rol, id, () => ({ soloLeer })));

export function agregarPorEnviar(rol: RolDeConversacion, id: string, texto: string, en: number): void {
  cambiar(rol, id, ({ porEnviar }) => ({
    escrito: '',
    porEnviar: [...porEnviar, { clave: generarClaveIdempotencia(), texto, estado: 'enviando', salio: false, incierto: false, en }],
  }));
}
export const cambiarPorEnviar = (rol: RolDeConversacion, id: string, cambio: (m: PorEnviar) => Partial<PorEnviar>): void =>
  cambiar(rol, id, ({ porEnviar }) => ({ porEnviar: porEnviar.map((m) => ({ ...m, ...cambio(m) })) }));
export const quitarPorEnviar = (rol: RolDeConversacion, id: string, clave: string): void =>
  cambiar(rol, id, ({ porEnviar }) => ({ porEnviar: porEnviar.filter((m) => m.clave !== clave) }));

/**
 * El refresco trajo mensajes propios que aquí seguían por salir: la respuesta se perdió o viene en camino. Cada uno quita el
 * primero que dice lo mismo y que ya se había intentado.
 */
export function reconocerEnviados(rol: RolDeConversacion, id: string, llegaron: readonly Mensaje[]): void {
  const { porEnviar } = leerEnEspera(rol, id);
  const quedan = [...porEnviar];
  for (const m of llegaron) {
    const cual = quedan.findIndex((p) => m.mio && p.salio && p.estado !== 'rechazado' && p.texto === m.texto);
    if (cual >= 0) quedan.splice(cual, 1);
  }
  if (quedan.length < porEnviar.length) cambiar(rol, id, () => ({ porEnviar: quedan }));
}

/** Con la sesión se va todo. */
export function olvidarCharlas(): void {
  generacion += 1;
  charlas = new Map();
  oyentes.forEach((oyente) => oyente());
}
