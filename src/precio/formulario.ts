// Lo que la persona cuenta antes de pedir un precio. Todo es opcional y vive solo en la memoria de la pantalla.
import type { ComparableDeclarado, SolicitudPrecio } from '../api/precioSugerido';

export const MAXIMO_DESCRIPCION_PRECIO = 600;
export const MAXIMO_COMPARABLES = 5;

export interface ComparableEscrito {
  clave: number;
  canonCentavos: number | null;
  area: string;
}
export type ErroresComparable = { canon?: string; area?: string };

const areaDe = (texto: string): number | null => {
  const limpio = texto.trim().replace(',', '.');
  const valor = /^\d+(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : NaN;
  return valor > 0 ? valor : null;
};
const vacio = (c: ComparableEscrito) => c.canonCentavos === null && c.area.trim() === '';

/** Los renglones vacíos no cuentan. Con área hace falta el valor; el área sola no sirve para comparar. */
export function armarSolicitud(
  descripcion: string,
  comparables: readonly ComparableEscrito[],
): { solicitud: SolicitudPrecio } | { errores: Record<number, ErroresComparable> } {
  const errores: Record<number, ErroresComparable> = {};
  const listos: ComparableDeclarado[] = [];
  for (const c of comparables) {
    if (vacio(c)) continue;
    const area = areaDe(c.area);
    const falla: ErroresComparable = {};
    if (!c.canonCentavos) falla.canon = 'Escribe cuánto piden al mes.';
    if (c.area.trim() !== '' && area === null) falla.area = 'Escribe el área en m², mayor que 0.';
    if (falla.canon || falla.area) errores[c.clave] = falla;
    else {
      listos.push({
        canon_centavos: c.canonCentavos as number,
        ...(area === null ? {} : { area_m2: area }),
      });
    }
  }
  if (Object.keys(errores).length > 0) return { errores };
  const texto = descripcion.trim();
  return {
    solicitud: {
      ...(texto ? { descripcion: texto } : {}),
      ...(listos.length > 0 ? { comparables: listos } : {}),
    },
  };
}
