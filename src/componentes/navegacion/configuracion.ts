export interface PestanaNav {
  /** Nombre de la ruta (archivo) de Expo Router que abre la pestaña. */
  clave: string;
  etiqueta: string;
}

/**
 * Pestañas del arrendador (diseño: Panel, Inmuebles, Contratos, Pagos, Más). Las claves son los
 * nombres de ruta de app/(arrendador)/(pestanas): contratos, pagos y más llevan el sufijo
 * "-arrendador" porque dos grupos de rutas no pueden compartir la misma URL (el inquilino tendrá
 * /pagos y /mas).
 */
export const PESTANAS_ARRENDADOR = [
  { clave: 'panel', etiqueta: 'Panel' },
  { clave: 'inmuebles', etiqueta: 'Inmuebles' },
  { clave: 'contratos-arrendador', etiqueta: 'Contratos' },
  { clave: 'pagos-arrendador', etiqueta: 'Pagos' },
  { clave: 'mas-arrendador', etiqueta: 'Más' },
] as const satisfies readonly PestanaNav[];

/** Pestañas del inquilino (diseño: Mi panel, Pagos, Solicitudes, Más). */
export const PESTANAS_INQUILINO = [
  { clave: 'mi-panel', etiqueta: 'Mi panel' },
  { clave: 'pagos', etiqueta: 'Pagos' },
  { clave: 'solicitudes', etiqueta: 'Solicitudes' },
  { clave: 'mas', etiqueta: 'Más' },
] as const satisfies readonly PestanaNav[];

export type ClaveArrendador = (typeof PESTANAS_ARRENDADOR)[number]['clave'];
export type ClaveInquilino = (typeof PESTANAS_INQUILINO)[number]['clave'];

/** Texto de la insignia: nada si es 0, "9+" desde 10. */
export function textoInsignia(cantidad: number | undefined): string | null {
  if (!cantidad || cantidad <= 0) return null;
  return cantidad > 9 ? '9+' : String(cantidad);
}
