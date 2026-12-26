// Hace cuánto pasó algo, para decirlo en palabras.

import { diasEntre, hoyBogota } from '../utilidades/fechas';

/** "hoy", "ayer" o "hace N días", por día de Bogotá. */
export function textoHace(creadoEn: string, ahora: Date = new Date()): string {
  const dias = Math.max(0, diasEntre(creadoEn, hoyBogota(ahora)));
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${dias} días`;
}
