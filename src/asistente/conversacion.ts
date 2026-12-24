import type { MensajeAsistente, RolAsistente, TurnoHistorial } from '../api/asistente';
import type { RolSesion } from '../sesion/tipos';
import type { Recorrido } from '../inicio/cobrar';
import type { AccionPreparada } from './acciones';
import type { BorradorAsistente, FuentePreparada, TarjetaPreparada } from './respuesta';

// Reglas del cuerpo que se manda al asistente (las del servidor: mensaje de 1 a 1000 caracteres,
// historial de hasta 10 turnos de 1 a 1500 caracteres, rol solo con ambos roles).
export const LARGO_MAXIMO_MENSAJE = 1000;
export const LARGO_MAXIMO_TURNO = 1500;
export const MAXIMO_TURNOS = 10;

/** Lo que la app sabe con certeza que pasó con un borrador. */
export type UsoBorrador =
  | { tipo: 'CONTRATO_CREADO'; contratoId: string }
  | { tipo: 'SOLICITUD_ENVIADA' };

/** Un mensaje de la conversación, solo en memoria (nunca se guarda en disco ni se registra). */
export interface MensajeChat {
  id: number;
  autor: TurnoHistorial['autor'];
  texto: string;
  /** Botones de la respuesta del asistente (ya filtrados para este rol); vacío en los de la persona. */
  acciones: AccionPreparada[];
  tarjetas?: TarjetaPreparada[];
  fuentes?: FuentePreparada[];
  borrador?: BorradorAsistente | null;
  /** Lo dice el servidor: hay un peligro (gas, fuego, inundación, chispas). */
  emergencia?: boolean;
  /** Instante ISO en que el servidor leyó los datos (o en que llegó la respuesta, si no lo dice). */
  calculadoEn?: string;
  uso?: UsoBorrador;
  /** La unidad o el contrato que la persona eligió en el chat cuando el borrador no lo traía. */
  elegido?: string;
  /** En un borrador de cobros: de cuáles ya se abrió WhatsApp y cuál sigue. */
  recorrido?: Recorrido;
}

/** Identifica el borrador de un mensaje fuera del chat. Lleva la hora: el id empieza de nuevo en cada arranque. */
export const claveDeMensaje = ({ id, calculadoEn }: MensajeChat) => `${id}|${calculadoEn ?? ''}`;

/** Hay un borrador más nuevo del mismo tipo: este ya no se usa (salvo que ya se haya usado). */
export function estaReemplazado(mensaje: MensajeChat, mensajes: readonly MensajeChat[]): boolean {
  if (!mensaje.borrador || mensaje.uso) return false;
  const { tipo } = mensaje.borrador;
  return mensajes.some((otro) => otro.id > mensaje.id && otro.borrador?.tipo === tipo);
}

/**
 * Cuerpo de POST /asistente/mensaje: el mensaje (recortado a 1000), los últimos 10 turnos anteriores con
 * cada texto cortado a 1500 (los vacíos no se mandan: el servidor los rechazaría) y, solo si la sesión
 * tiene ambos roles, el rol activo. Sin historial ni rol, esas claves no van.
 */
export function armarCuerpo(
  mensaje: string,
  anteriores: readonly MensajeChat[],
  rol: RolAsistente | undefined,
): MensajeAsistente {
  const historial: TurnoHistorial[] = anteriores
    .filter((turno) => turno.texto.trim() !== '')
    .slice(-MAXIMO_TURNOS)
    .map((turno) => ({ autor: turno.autor, texto: turno.texto.slice(0, LARGO_MAXIMO_TURNO) }));

  return {
    mensaje: mensaje.slice(0, LARGO_MAXIMO_MENSAJE),
    ...(historial.length > 0 ? { historial } : {}),
    ...(rol ? { rol } : {}),
  };
}

/**
 * El rol se manda SOLO si la sesión tiene los dos (el servidor lo exige entonces y lo rechaza si no
 * coincide con el token). Con un solo rol, el servidor lo toma del token y no se manda nada.
 */
export function rolParaEnviar(
  rolActivo: RolSesion,
  rolesDeLaSesion: readonly RolSesion[],
): RolAsistente | undefined {
  const tieneAmbos = rolesDeLaSesion.includes('arrendador') && rolesDeLaSesion.includes('inquilino');
  if (!tieneAmbos) return undefined;
  return rolActivo === 'arrendador' ? 'ARRENDADOR' : 'INQUILINO';
}
