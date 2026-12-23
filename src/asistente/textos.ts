// Textos del asistente que dependen de los datos. Puros: se prueban sin montar nada.
import { formatearFechaAbreviada, hoyBogota, horaBogota } from '../utilidades/fechas';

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
