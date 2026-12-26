// Qué dibujo representa un lugar mientras no haya foto (LEEME §3 «Imágenes»). Sale del tipo de unidad; las
// iguales se distinguen por el color de la cama.
import type { components } from '../../api/tipos.gen';
import type { NombreDibujo } from './dibujos';

export type TipoUnidad = components['schemas']['TipoUnidad'];

const HABITACIONES = [
  'habitacion',
  'habitacion2',
  'habitacion3',
  'habitacion4',
  'habitacion5',
] as const satisfies readonly NombreDibujo[];

/** El dibujo de una unidad. `orden` es su puesto dentro del inmueble: cambia el dibujo de las que son iguales. */
export function dibujoDeUnidad(tipo: TipoUnidad | null | undefined, orden = 0): NombreDibujo {
  switch (tipo) {
    case 'CASA':
      return 'casa';
    case 'LOCAL':
      return 'local';
    case 'PARQUEADERO':
      return 'parqueadero';
    default:
      return HABITACIONES[Math.abs(orden) % HABITACIONES.length];
  }
}

/** Con más de una unidad, un edificio; con una sola, el de su unidad; sin unidades todavía, una casa. */
export function dibujoDeInmueble(unidades: readonly { tipo: TipoUnidad }[] | undefined): NombreDibujo {
  if (!unidades) return 'edificio';
  if (unidades.length > 1) return 'edificio';
  return unidades.length === 1 ? dibujoDeUnidad(unidades[0].tipo) : 'casa';
}
