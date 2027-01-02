// Lo que se cuenta al preguntar por un lugar: qué va puesto porque ya se sabe (R22) y qué falta. Puro.
import type { ConversacionBusca, DatosPreguntar } from '../api/conversaciones';
import type { AnuncioDetalle } from '../api/portal';
import { compararFechas } from '../utilidades/fechas';
import { nombreDeQuienArrienda } from '../portal/anuncio';
import { sumarDias } from './horarios';

export const MAXIMO_PERSONAS = 20;
/** Desde aquí se dice cuántas son. */
export const MUCHAS = 4;
export const LARGO_MENSAJE = 1000;

export interface Respuestas {
  personas: number | null;
  mascota: DatosPreguntar['mascota'] | null;
  codeudor: DatosPreguntar['codeudor'] | null;
  mudanza: string;
  mensaje: string;
}

/** ¿Alguien va a vivir ahí? Un local y un parqueadero no preguntan con cuántos ni con qué mascota. */
export const esParaVivir = (tipo: AnuncioDetalle['tipo']): boolean => tipo !== 'LOCAL' && tipo !== 'PARQUEADERO';
/**
 * Este servidor las pide siempre. Para lo que no es vivienda se manda «1 persona, sin mascota», y la pantalla lo dice: nada va
 * sin que la persona lo vea. Cuando las acepte vacías, esto y su renglón se quitan.
 */
export const SIN_VIVIR = { personas: 1, mascota: 'NO' } as const;

/** De hoy a un año. */
export const rangoDeMudanza = (hoy: string) => ({ desde: hoy, hasta: sumarDias(hoy, 365) });

export const mensajeSugerido = (arrienda: string): string => {
  const nombre = nombreDeQuienArrienda(arrienda);
  return `Hola${nombre ? `, ${nombre}` : ''}. ¿Todavía está libre? ¿Cuándo lo puedo visitar?`;
};

/** `antes`: lo que contó la última vez que preguntó por otro lugar. */
export function respuestasPuestas(
  anuncio: Pick<AnuncioDetalle, 'tipo' | 'libre_desde' | 'arrienda'>,
  hoy: string,
  antes: ConversacionBusca['presentacion'] | undefined,
): Respuestas {
  const { libre_desde: libre } = anuncio;
  const { hasta } = rangoDeMudanza(hoy);
  const desdeLibre = libre !== null && compararFechas(libre, hoy) > 0 && compararFechas(libre, hasta) <= 0 ? libre : hoy;
  const yaDijo = antes?.mudanza_desde;
  const vive = esParaVivir(anuncio.tipo);
  return {
    personas: vive ? (antes?.personas ?? null) : SIN_VIVIR.personas,
    mascota: vive ? (antes?.mascota ?? null) : SIN_VIVIR.mascota,
    codeudor: antes?.codeudor ?? null,
    // No se puede mudar antes de que esté libre.
    mudanza: yaDijo && compararFechas(yaDijo, desdeLibre) > 0 && compararFechas(yaDijo, hasta) <= 0 ? yaDijo : desdeLibre,
    mensaje: mensajeSugerido(anuncio.arrienda),
  };
}

export type Errores = Partial<Record<keyof Respuestas, string>>;
export function revisar(r: Respuestas, hoy: string): { datos: DatosPreguntar } | { errores: Errores } {
  const { desde, hasta } = rangoDeMudanza(hoy);
  const errores: Errores = {
    ...(r.personas === null ? { personas: 'Di cuántos van a vivir ahí.' } : {}),
    ...(r.mascota === null ? { mascota: 'Di si tienes mascota.' } : {}),
    ...(r.codeudor === null ? { codeudor: 'Di si tienes codeudor.' } : {}),
    ...(compararFechas(r.mudanza, desde) < 0 || compararFechas(r.mudanza, hasta) > 0
      ? { mudanza: 'Escoge un día entre hoy y dentro de un año.' }
      : {}),
    ...(r.mensaje.trim() === '' ? { mensaje: 'Escríbele algo.' } : {}),
  };
  if (r.personas === null || r.mascota === null || r.codeudor === null || Object.keys(errores).length > 0) return { errores };
  return {
    datos: { personas: r.personas, mascota: r.mascota, codeudor: r.codeudor, mudanza_desde: r.mudanza, mensaje: r.mensaje.trim() },
  };
}
