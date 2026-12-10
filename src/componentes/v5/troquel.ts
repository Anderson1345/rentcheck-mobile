// Geometría del borde troquelado del papel (diseño: círculos de 5 px de radio cada 14 px, arriba y
// abajo). Funciones puras: el componente Papel solo las dibuja.

export const RADIO_TROQUEL = 5;
export const PASO_TROQUEL = 14;

/** Centro horizontal de cada círculo: uno por tramo completo, con el sobrante repartido a los lados. */
export function centrosTroquel(ancho: number, paso: number = PASO_TROQUEL): number[] {
  const cantidad = Math.max(0, Math.floor(ancho / paso));
  const margen = (ancho - cantidad * paso) / 2;
  return Array.from({ length: cantidad }, (_, i) => margen + paso / 2 + i * paso);
}

/**
 * Trazo SVG del contorno del papel: un rectángulo con medios círculos mordidos hacia adentro en el
 * borde de arriba y en el de abajo.
 */
export function trazoTroquel(
  ancho: number,
  alto: number,
  radio: number = RADIO_TROQUEL,
  paso: number = PASO_TROQUEL,
): string {
  if (ancho <= 0 || alto <= 0) return '';
  const centros = centrosTroquel(ancho, paso);
  const arriba = centros
    .map((c) => `L${c - radio} 0A${radio} ${radio} 0 0 0 ${c + radio} 0`)
    .join('');
  const abajo = [...centros]
    .reverse()
    .map((c) => `L${c + radio} ${alto}A${radio} ${radio} 0 0 0 ${c - radio} ${alto}`)
    .join('');
  return `M0 0${arriba}L${ancho} 0L${ancho} ${alto}${abajo}L0 ${alto}Z`;
}
