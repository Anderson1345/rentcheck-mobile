// Los enlaces privados en palabras. Lo que se responde desde un enlace no es una respuesta desde la cuenta de esa
// persona: nunca se dice con su nombre.
import type { Enlace, EstadoEnlace } from '../api/enlaces';
import type { PagoRespuesta } from '../api/pagos';
import { formatearFechaLarga } from '../utilidades/fechas';
import { primerNombre } from './presentacion';
import { deLoQueCubre } from './situacion';

export type GrupoDeEnlaces = 'abiertos' | 'respondidos' | 'cerrados';

const GRUPO: Record<EstadoEnlace, GrupoDeEnlaces> = {
  VIGENTE: 'abiertos',
  RESPONDIDO: 'respondidos',
  VENCIDO: 'cerrados',
  ANULADO: 'cerrados',
};

/** Uno que la app no conozca queda con los que ya no abren: ahí no se ofrece nada. */
export const grupoDeEnlace = (e: Pick<Enlace, 'estado'>): GrupoDeEnlaces =>
  GRUPO[e.estado] ?? 'cerrados';

export const tituloDeEnlace = (e: Pick<Enlace, 'proposito' | 'pago'>): string => {
  const de = e.pago ? ` ${deLoQueCubre(e.pago)}` : '';
  if (e.proposito === 'VER_RECIBO') return `Recibo${de}`;
  return e.proposito === 'RESPONDER_PAGO' ? `¿Está bien el pago${de}?` : 'Enlace';
};

export function detalleDeEnlace(e: Enlace): string {
  const para = `Para ${primerNombre(e.contrato.inquilino_nombre)}, ${e.contrato.unidad_nombre}`;
  const COMO: Record<EstadoEnlace, string> = {
    VIGENTE: `Vence el ${formatearFechaLarga(e.vence_en)}`,
    RESPONDIDO: textoRespuestaDeEnlace(e.respuesta),
    VENCIDO: `Se venció el ${formatearFechaLarga(e.vence_en)}`,
    ANULADO: 'Lo anulaste, ya no abre',
  };
  return [para, COMO[e.estado]].filter(Boolean).join('. ');
}

function textoRespuestaDeEnlace(respuesta: Enlace['respuesta']): string {
  if (respuesta === 'ESTA_BIEN') return 'Se respondió desde el enlace: está bien';
  if (respuesta === 'NO_FUE_ASI') return 'Se respondió desde el enlace: no fue así';
  return 'Se respondió desde el enlace';
}

/** Qué ha dicho quien vive ahí de un pago que anotó quien arrienda. */
export function queRespondio(
  pago: Pick<PagoRespuesta, 'respuesta_inquilino' | 'respondido_medio'>,
  nombre: string,
): string {
  const desdeEnlace = pago.respondido_medio === 'ENLACE';
  if (pago.respuesta_inquilino === 'CONFIRMO') {
    return desdeEnlace ? 'Se respondió desde el enlace que está bien.' : `${nombre} dijo que está bien.`;
  }
  if (pago.respuesta_inquilino === 'NO_FUE_ASI') {
    return desdeEnlace ? 'Se respondió desde el enlace que no fue así.' : `${nombre} dice que no fue así.`;
  }
  return `${nombre} todavía no ha dicho si está bien.`;
}

export const mensajeDeEnlace = (
  e: Pick<Enlace, 'proposito' | 'pago' | 'vence_en'>,
  nombre: string,
  url: string,
): string => {
  const de = e.pago ? ` ${deLoQueCubre(e.pago)}` : '';
  const que =
    e.proposito === 'RESPONDER_PAGO'
      ? `Anoté el pago${de}. Mira si está bien aquí`
      : `Aquí está el recibo${de}`;
  return `Hola, ${nombre}. ${que}: ${url}\nSe puede abrir hasta el ${formatearFechaLarga(e.vence_en)}.`;
};
