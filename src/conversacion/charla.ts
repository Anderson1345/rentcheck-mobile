// Una conversación en la memoria de las consultas: lo último que dijo el servidor de ella y sus mensajes, que crecen hacia
// los dos lados. Nunca se vuelve a pedir toda: lo nuevo llega con `despues_de` y lo de atrás con `cursor`. Puro.
import type { Conversacion, DetalleConversacion, Mensaje, RolDeConversacion } from '../api/conversaciones';

/** El nombre que manda el servidor cuando esa persona cerró su cuenta. */
export const CUENTA_CERRADA = 'Cuenta cerrada';
const MENSAJE_BORRADO = 'Mensaje borrado';
/** Las fotos vienen con una dirección que vence en 1 hora: cambiarla antes solo la haría parpadear. */
const FOTO_SIRVE_MS = 45 * 60_000;

export interface CharlaGuardada<R extends RolDeConversacion = RolDeConversacion> {
  /** Cómo está, sin los mensajes. */
  cabeza: Conversacion[R];
  /** Del más viejo al más nuevo, sin huecos. */
  mensajes: readonly Mensaje[];
  /** Propios que el servidor ya recibió pero que el refresco todavía no trae: antes de ellos puede faltar alguno. */
  sueltos: readonly Mensaje[];
  /** El cursor de los de más atrás; null si ya están todos. */
  atras: string | null;
  avisoNoPagues: boolean;
  /** Quedaron más nuevos sin traer. */
  faltanNuevos: boolean;
  /** Sube con cada respuesta a algo que hizo la persona: lo que se pidió antes ya no dice cómo está. */
  vuelta: number;
  /** Cuándo pasó algo por última vez. */
  novedadEn: number;
  fotoEn: number;
}

function partir<R extends RolDeConversacion>(detalle: DetalleConversacion[R]) {
  const { mensajes, siguiente_cursor, hay_mas_nuevos, aviso_no_pagues, ...cabeza } = detalle;
  return { mensajes, siguiente_cursor, hay_mas_nuevos, aviso_no_pagues, cabeza: cabeza as unknown as Conversacion[R] };
}

export function abrirCharla<R extends RolDeConversacion>(detalle: DetalleConversacion[R], ahora: number): CharlaGuardada<R> {
  const { cabeza, ...d } = partir<R>(detalle);
  return {
    cabeza,
    mensajes: d.mensajes,
    sueltos: [],
    atras: d.siguiente_cursor,
    avisoNoPagues: d.aviso_no_pagues,
    faltanNuevos: d.hay_mas_nuevos,
    vuelta: 0,
    novedadEn: ahora,
    fotoEn: ahora,
  };
}

/** Desde cuál pedir lo nuevo. Nunca desde uno suelto: se perdería el que llegó justo antes. */
export const ultimoSeguro = (c: Pick<CharlaGuardada, 'mensajes'>): string | undefined => c.mensajes.at(-1)?.id;

const nombreDeLaOtra = (c: Conversacion[RolDeConversacion]): string =>
  'quien_busca' in c ? c.quien_busca.nombre : c.anuncio.arrienda;

/** Al cerrar su cuenta se borra lo que escribió: lo que ya estaba en la pantalla también. */
const sinLoBorrado = (mensajes: readonly Mensaje[], cabeza: Conversacion[RolDeConversacion]): readonly Mensaje[] =>
  nombreDeLaOtra(cabeza) !== CUENTA_CERRADA || mensajes.every((m) => m.mio || m.borrado)
    ? mensajes
    : mensajes.map((m) => (m.mio ? m : { ...m, texto: MENSAJE_BORRADO, borrado: true }));

/** La misma foto con otra firma no es un cambio. */
function conLaFotoDeAntes<R extends RolDeConversacion>(
  antes: CharlaGuardada<R>,
  cabeza: Conversacion[R],
  ahora: number,
): { cabeza: Conversacion[R]; fotoEn: number } {
  const vieja = (antes.cabeza.anuncio as { foto_url?: string | null }).foto_url;
  const nueva = (cabeza.anuncio as { foto_url?: string | null }).foto_url;
  if (!vieja || !nueva || ahora - antes.fotoEn > FOTO_SIRVE_MS) return { cabeza, fotoEn: ahora };
  return { cabeza: { ...cabeza, anuncio: { ...cabeza.anuncio, foto_url: vieja } } as Conversacion[R], fotoEn: antes.fotoEn };
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** `alDia`: nada cambió por aquí desde que se pidió. Si cambió, solo cuentan los mensajes. */
export function traerNuevos<R extends RolDeConversacion>(
  antes: CharlaGuardada<R>,
  detalle: DetalleConversacion[R],
  { alDia, ahora }: { alDia: boolean; ahora: number },
): { charla: CharlaGuardada<R>; nuevos: readonly Mensaje[] } {
  const d = partir<R>(detalle);
  const ya = new Set(antes.mensajes.map((m) => m.id));
  const nuevos = d.mensajes.filter((m) => !ya.has(m.id));
  const llegaron = new Set(nuevos.map((m) => m.id));
  const { cabeza, fotoEn } = alDia ? conLaFotoDeAntes<R>(antes, d.cabeza, ahora) : antes;
  const cambio = nuevos.length > 0 || !igual(cabeza, antes.cabeza);
  return {
    nuevos,
    charla: {
      ...antes,
      cabeza,
      fotoEn,
      mensajes: sinLoBorrado(nuevos.length > 0 ? [...antes.mensajes, ...nuevos] : antes.mensajes, cabeza),
      sueltos: antes.sueltos.filter((m) => !llegaron.has(m.id) && !ya.has(m.id)),
      avisoNoPagues: d.aviso_no_pagues,
      faltanNuevos: d.hay_mas_nuevos,
      novedadEn: cambio ? ahora : antes.novedadEn,
    },
  };
}

/** Los de más atrás. Lo demás de esa respuesta no cuenta: se pidió para leer lo viejo. */
export function traerAtras<R extends RolDeConversacion>(antes: CharlaGuardada<R>, detalle: DetalleConversacion[R]): CharlaGuardada<R> {
  const ya = new Set(antes.mensajes.map((m) => m.id));
  return {
    ...antes,
    mensajes: sinLoBorrado([...detalle.mensajes.filter((m) => !ya.has(m.id)), ...antes.mensajes], antes.cabeza),
    atras: detalle.siguiente_cursor,
  };
}

/** Lo que respondió el servidor a algo que hizo la persona. */
export function ponerCabeza<R extends RolDeConversacion>(
  antes: CharlaGuardada<R>,
  cabeza: Conversacion[R],
  ahora: number,
): CharlaGuardada<R> {
  return { ...antes, ...conLaFotoDeAntes(antes, cabeza, ahora), vuelta: antes.vuelta + 1, novedadEn: ahora };
}

export function ponerEnviado<R extends RolDeConversacion>(antes: CharlaGuardada<R>, mensaje: Mensaje, ahora: number): CharlaGuardada<R> {
  if ([...antes.mensajes, ...antes.sueltos].some((m) => m.id === mensaje.id)) return antes;
  return { ...antes, sueltos: [...antes.sueltos, mensaje], novedadEn: ahora };
}

/** Sin la dirección ni el celular de nadie (R35). */
export function sinLoPrivado<C extends Conversacion[RolDeConversacion]>(c: C): C {
  const visita = c.visita && 'lugar' in c.visita ? { ...c.visita, lugar: null } : c.visita;
  return { ...c, visita, whatsapp: null };
}

const MINUTO = 60_000;
/** Cada cuánto preguntar por lo nuevo: 10 segundos, y más despacio si hace rato no pasa nada. */
export const pausaParaPreguntar = (sinNovedadMs: number): number =>
  sinNovedadMs < MINUTO ? 10_000 : sinNovedadMs < 5 * MINUTO ? 20_000 : 30_000;

// ---- En qué va ----

export type PasoDeCharla = 'pregunta' | 'visita' | 'contrato';
export const PASOS: readonly { clave: PasoDeCharla; nombre: string }[] = [
  { clave: 'pregunta', nombre: 'Pregunta' },
  { clave: 'visita', nombre: 'Visita' },
  { clave: 'contrato', nombre: 'Contrato' },
];
export function pasoDe(c: Pick<Conversacion[RolDeConversacion], 'contrato' | 'toca' | 'visita'>): PasoDeCharla {
  if (c.contrato !== null || c.toca === 'ACEPTAR_CONTRATO') return 'contrato';
  return c.visita === null || c.visita.estado === 'CANCELADA' || c.visita.estado === 'REEMPLAZADA' ? 'pregunta' : 'visita';
}
export const visitaEnPie = (c: Pick<Conversacion[RolDeConversacion], 'visita'>): boolean =>
  c.visita?.estado === 'PROPUESTA' || c.visita?.estado === 'CONFIRMADA';
