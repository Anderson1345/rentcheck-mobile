/** Ancho medio de una letra de Figtree 700, en proporción al tamaño (medido sobre los textos de la app). */
const ANCHO_LETRA = 0.56;
const TAMANO = 17;
const RELLENO = 16;

/** Si la palabra más larga cabe entera en `ancho` (una opción puede ocupar varias líneas, pero no partir palabras). */
export function cabenLasPalabras(
  textos: readonly string[],
  ancho: number,
  escalaLetra: number,
): boolean {
  const masLarga = Math.max(0, ...textos.flatMap((t) => t.split(' ')).map((p) => p.length));
  return masLarga * TAMANO * ANCHO_LETRA * escalaLetra <= ancho;
}

/**
 * Si cada opción cabe en una sola línea dentro de su parte de la barra. Si no, la barra pasa a opciones
 * sueltas: una palabra nunca se parte ni se corta (LEEME §3 y §9).
 */
export function cabenEnBarra(
  etiquetas: readonly string[],
  anchoBarra: number,
  escalaLetra: number,
): boolean {
  if (etiquetas.length === 0) return true;
  const parte = (anchoBarra - 10) / etiquetas.length;
  const masLarga = Math.max(...etiquetas.map((e) => e.length));
  return masLarga * TAMANO * ANCHO_LETRA * escalaLetra + RELLENO <= parte;
}
