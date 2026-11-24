// Reintento del asistente (ASIS-A2): cuánto esperar antes de dejar tocar "Reintentar" cuando el proveedor
// de IA está ocupado (429 IA_PROVEEDOR_OCUPADO). Lógica pura: la cuenta regresiva en pantalla usa
// useCuentaRegresiva (src/utilidades/cuentaRegresiva.ts).

/** Si el servidor no dice cuánto esperar (el proveedor no dio Retry-After). */
export const SEGUNDOS_REINTENTO_POR_DEFECTO = 5;
/** Aunque el servidor pida más, no se deja a la persona esperando más de esto. */
export const SEGUNDOS_REINTENTO_MAXIMO = 60;

/**
 * Segundos de espera a partir de `detalles` del error (`{ reintentar_en_segundos }`): el valor del servidor
 * redondeado hacia arriba (nunca se deja esperar de menos), con tope de 60 s; 5 s si falta o no es un
 * número positivo.
 */
export function segundosParaReintentar(detalles: unknown): number {
  if (typeof detalles !== 'object' || detalles === null || Array.isArray(detalles)) {
    return SEGUNDOS_REINTENTO_POR_DEFECTO;
  }
  const valor = (detalles as { reintentar_en_segundos?: unknown }).reintentar_en_segundos;
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor <= 0) {
    return SEGUNDOS_REINTENTO_POR_DEFECTO;
  }
  return Math.min(SEGUNDOS_REINTENTO_MAXIMO, Math.max(1, Math.ceil(valor)));
}

/** Texto del botón: con tiempo por esperar dice cuánto; en 0, solo "Reintentar". */
export function tituloReintento(restantes: number): string {
  return restantes > 0 ? `Reintentar en ${restantes} s` : 'Reintentar';
}
