// Textos del asistente que dependen de los datos. Puros: se prueban sin montar nada.
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaAbreviada, hoyBogota, horaBogota } from '../utilidades/fechas';
import type { FilaPreparada, FuentePreparada } from './respuesta';

/** "2026-12-12T15:30:00Z" → "10:30 a. m." (hora de Bogotá). */
function hora12(instante: string): string {
  const [hora, minutos] = horaBogota(instante).split(':');
  const h = Number(hora);
  return `${h % 12 === 0 ? 12 : h % 12}:${minutos} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Cuándo leyó los datos el servidor; con la fecha si ya no es de hoy (la conversación puede seguir abierta). */
export function textoConsultado(instante: string, ahora: Date): string {
  const dia = hoyBogota(new Date(instante));
  const hora = `a las ${hora12(instante)}`;
  return dia === hoyBogota(ahora)
    ? `Consultado ${hora}`
    : `Consultado el ${formatearFechaAbreviada(dia)}, ${hora}`;
}

/** El valor de una fila tal como llega: el texto del servidor o los centavos en pesos. */
export function valorDeFila(fila: FilaPreparada): string | null {
  if (fila.valor_texto) return fila.valor_texto;
  return fila.valor_centavos === undefined ? null : centavosAPesosTexto(fila.valor_centavos);
}

/**
 * El tono en palabras, para que nunca dependa solo del color. No repite lo que la fila ya dice («3 días de
 * mora», «Vencido»). «Al día» se marca con un ✓ y al lector de pantalla se le dice.
 */
export function textoDeTono({ tono, etiqueta, detalle }: FilaPreparada): string | null {
  if (tono === 'NEUTRO') return null;
  if (tono === 'ATENCION') return 'Atención';
  if (tono === 'BIEN') return 'Bien';
  return /mora|venc/i.test(`${etiqueta} ${detalle ?? ''}`) ? null : 'Vencido';
}

/** "Ley 820 de 2003, artículo 20". */
export function nombreDeFuente({ norma, articulo }: FuentePreparada): string {
  if (articulo === '') return norma;
  return `${norma}, ${/^art/i.test(articulo) ? articulo : `artículo ${articulo}`}`;
}
