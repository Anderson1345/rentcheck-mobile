// La conversación del asistente, SOLO en memoria (IA2-A): vive fuera de la pantalla para que siga ahí al volver
// y nunca se escribe en disco, en la caché de consultas ni en logs. Es de UN usuario en UN rol (`dueno`): con
// otro dueño se lee vacía. La borran «Nueva conversación» y la sesión (al arrancar la app, al entrar y al cerrar, a
// mano o por 401: ver sesion/controlador). Sin React y sin API: aquí solo está el estado.
import type { RolSesion } from '../sesion/tipos';
import type { UrgenciaSolicitud } from '../api/mantenimiento';
import type { BorradorGuardado } from '../contratos/borrador';
import { claveDeMensaje, type MensajeChat, type UsoBorrador } from './conversacion';

export interface EstadoAsistente {
  mensajes: readonly MensajeChat[];
  enviando: boolean;
  error: string | null;
  /** Si el último fallo se puede reintentar: segundos de espera y un número que cambia con cada fallo. */
  reintento: { segundos: number; fallo: number } | null;
  /** El último mensaje que no se pudo enviar (para «Reintentar» sin que la persona lo reescriba). */
  textoFallido: string | null;
  /** Lo que hay escrito en el campo, sin enviar. */
  campo: string;
}

/**
 * Un borrador que va del chat a la pantalla donde se revisa. Viaja por aquí y no por la URL; la pantalla lo
 * suelta apenas lo recibe.
 */
export type Entrega =
  | { tipo: 'CONTRATO'; borrador: BorradorGuardado }
  | {
      tipo: 'ARREGLO';
      /** El mensaje del chat del que salió (para marcarlo como enviado). */
      clave: string;
      contratoId: string;
      descripcion: string;
      urgencia: UrgenciaSolicitud;
    };

const VACIO: EstadoAsistente = {
  mensajes: [],
  enviando: false,
  error: null,
  reintento: null,
  textoFallido: null,
  campo: '',
};

let dueno: string | null = null;
let estado = VACIO;
let entrega: Entrega | null = null;
/** Sube con cada borrado: una respuesta que llega después ya no pertenece a la conversación. */
let generacion = 0;
/** Nunca se reinicia: el id de un mensaje borrado no lo hereda otro. */
let ultimoId = 0;
const oyentes = new Set<() => void>();

function publicar(nuevo: EstadoAsistente) {
  estado = nuevo;
  oyentes.forEach((oyente) => oyente());
}

export const duenoDe = (rol: RolSesion, usuarioId: string | undefined) => `${rol}|${usuarioId ?? ''}`;

export function suscribirAsistente(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export const leerAsistente = (de: string): EstadoAsistente => (de === dueno ? estado : VACIO);

export const generacionActual = () => generacion;
export const siguienteId = () => (ultimoId += 1);

/** Cambia la conversación de `de`; si la que había era de otro usuario o rol, se descarta. */
export function cambiarAsistente(
  de: string,
  cambio: (actual: EstadoAsistente) => Partial<EstadoAsistente>,
): void {
  if (de !== dueno) {
    limpiarAsistente();
    dueno = de;
  }
  publicar({ ...estado, ...cambio(estado) });
}

/** Cambia un mensaje, si todavía está en la conversación. */
export function cambiarMensaje(
  id: number,
  cambio: (actual: MensajeChat) => Partial<MensajeChat>,
): void {
  if (!estado.mensajes.some((mensaje) => mensaje.id === id)) return;
  publicar({
    ...estado,
    mensajes: estado.mensajes.map((m) => (m.id === id ? { ...m, ...cambio(m) } : m)),
  });
}

/** Lo que la app sabe con certeza que pasó con el borrador de `clave`; si el chat ya no lo tiene, nada. */
export function marcarUso(clave: string, uso: UsoBorrador): void {
  const mensaje = estado.mensajes.find((m) => claveDeMensaje(m) === clave);
  if (mensaje) cambiarMensaje(mensaje.id, () => ({ uso }));
}

/** Deja un ejemplo en el campo, sin enviarlo. Si la persona ya había escrito algo, no se toca. */
export function proponerTexto(de: string, texto: string): void {
  cambiarAsistente(de, ({ campo }) => (campo.trim() === '' ? { campo: texto } : {}));
}

export function entregar(nueva: Entrega): void {
  entrega = nueva;
}

export const leerEntrega = <T extends Entrega['tipo']>(tipo: T) =>
  entrega?.tipo === tipo ? (entrega as Extract<Entrega, { tipo: T }>) : null;

export function soltarEntrega(): void {
  entrega = null;
}

/** Borra todo: mensajes, tarjetas, borradores y lo escrito. */
export function limpiarAsistente(): void {
  generacion += 1;
  dueno = null;
  entrega = null;
  if (estado !== VACIO) publicar(VACIO);
}
