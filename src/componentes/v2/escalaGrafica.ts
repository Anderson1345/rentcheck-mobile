// Escala de las gráficas de barras v2: un tope «redondo» por encima del dato más alto, dos líneas guía
// (el tope y su mitad) y la unidad en que se rotulan (millones o miles de pesos). Funciones puras, en
// centavos enteros: la gráfica no calcula nada de negocio, solo decide cómo dibujar lo que le dan.

const MILLON_CENTAVOS = 100_000_000;
const MIL_CENTAVOS = 100_000;
/** Factores «redondos» del tope: 1, 1,2, 1,5, 2, 2,5, 3, 4, 5, 6, 8 y 10 veces la potencia de diez. */
const FACTORES = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/**
 * El menor tope redondo que no queda por debajo del máximo (en centavos). Sin datos (todo en cero) el
 * tope es un millón de pesos, para que la escala se vea aunque no haya barras.
 */
export function topeDeEscala(maximoCentavos: number): number {
  if (!Number.isFinite(maximoCentavos) || maximoCentavos <= 0) return MILLON_CENTAVOS;
  const potencia = 10 ** Math.floor(Math.log10(maximoCentavos));
  for (const factor of FACTORES) {
    // Se redondea para que 1,2 × 10^k no quede unos centavos por debajo por coma flotante.
    const tope = Math.round(factor * potencia);
    if (tope >= maximoCentavos) return tope;
  }
  return Math.round(10 * potencia);
}

export type UnidadEscala = 'millones' | 'miles';

/** Millones de pesos desde el millón; por debajo, miles de pesos. */
export function unidadDeEscala(topeCentavos: number): UnidadEscala {
  return topeCentavos >= MILLON_CENTAVOS ? 'millones' : 'miles';
}

/** «Millones de pesos · COP» o «Miles de pesos · COP». */
export function leyendaDeUnidad(unidad: UnidadEscala): string {
  return unidad === 'millones' ? 'Millones de pesos · COP' : 'Miles de pesos · COP';
}

/** 1 500 000 000 centavos → «15»; 250 000 000 → «2,5»; 75 000 000 → «0,75» (coma decimal, sin ceros sobrantes). */
export function rotuloDeEscala(centavos: number, unidad: UnidadEscala): string {
  const divisor = unidad === 'millones' ? MILLON_CENTAVOS : MIL_CENTAVOS;
  const valor = Math.round((centavos / divisor) * 100) / 100;
  const [entero, decimales] = String(valor).split('.');
  const conPuntos = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decimales ? `${conPuntos},${decimales}` : conPuntos;
}

/** Alto en píxeles de un valor dentro de una zona de `altoMaximo` píxeles cuyo tope es `tope` (nunca negativo). */
export function altoDeBarra(valorCentavos: number, topeCentavos: number, altoMaximo: number): number {
  if (valorCentavos <= 0 || topeCentavos <= 0) return 0;
  return Math.round((Math.min(valorCentavos, topeCentavos) / topeCentavos) * altoMaximo);
}
