// Escoger barrios y localidades de los que da el servidor (GET /portal/zonas). Con todos en una ciudad, la ciudad también va
// en la búsqueda: hay barrios que se llaman igual en varias.
import type { Filtros, Zonas } from '../api/portal';
import { plural } from '../panel/presentacion';

/** Lo que recibe el servidor en una búsqueda. */
export const MAXIMO_DE_ZONAS = 20;
const A_LA_VISTA = 4;
const ENCONTRADAS = 8;

export interface Zona {
  clase: 'ciudad' | 'localidad' | 'barrio';
  nombre: string;
  ciudad: string;
  anuncios: number;
}

const igualar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
export const mismoNombre = (a: string, b: string) => igualar(a) === igualar(b);

/** Primero las que tienen anuncios. Un barrio que se llama como su localidad sale una vez: la búsqueda es por el nombre. */
export function zonasPara(zonas: Zonas, escrito: string): Zona[] {
  const buscado = igualar(escrito);
  const vistas = new Set<string>();
  const todas: Zona[] = [
    ...zonas.ciudades.map((c) => ({ ...c, clase: 'ciudad' as const, ciudad: c.nombre })),
    ...zonas.localidades.map((z) => ({ ...z, clase: 'localidad' as const })),
    ...zonas.barrios.map((z) => ({ ...z, clase: 'barrio' as const })),
  ].filter((z) => {
    const clave = z.clase === 'ciudad' ? `ciudad:${igualar(z.nombre)}` : `${igualar(z.ciudad)}:${igualar(z.nombre)}`;
    return !vistas.has(clave) && Boolean(vistas.add(clave));
  });
  if (buscado === '') {
    // Sin escribir, solo las que tienen algo; las ciudades, si hay de dónde escoger.
    return todas
      .filter((z) => z.anuncios > 0 && (z.clase !== 'ciudad' || zonas.ciudades.length > 1))
      .sort((a, b) => b.anuncios - a.anuncios)
      .slice(0, A_LA_VISTA);
  }
  const puesto = (z: Zona) => (igualar(z.nombre).startsWith(buscado) ? 0 : 1);
  return todas
    .filter((z) => igualar(z.nombre).includes(buscado))
    .sort((a, b) => puesto(a) - puesto(b) || b.anuncios - a.anuncios)
    .slice(0, ENCONTRADAS);
}

export const detalleDeZona = ({ clase, ciudad, anuncios }: Zona): string => {
  const que = clase === 'ciudad' ? 'Toda la ciudad' : clase === 'localidad' ? `Localidad de ${ciudad}` : `Barrio de ${ciudad}`;
  return `${que}, ${anuncios === 0 ? 'ninguno por ahora' : `${anuncios} ${plural(anuncios, 'lugar', 'lugares')}`}`;
};

type Donde = Pick<Filtros, 'ciudad' | 'zonas'>;
export const estaPuesta = (donde: Donde, zona: Zona): boolean =>
  zona.clase === 'ciudad'
    ? (donde.zonas ?? []).length === 0 && Boolean(donde.ciudad) && mismoNombre(donde.ciudad ?? '', zona.nombre)
    : (donde.zonas ?? []).some((z) => mismoNombre(z, zona.nombre)) &&
      (!donde.ciudad || mismoNombre(donde.ciudad, zona.ciudad));

export function quitarZona(donde: Donde, nombre: string): Donde {
  const zonas = (donde.zonas ?? []).filter((z) => !mismoNombre(z, nombre));
  return { zonas, ciudad: zonas.length === 0 ? null : donde.ciudad };
}

/** La pone o la quita. Escoger la ciudad entera deja sin efecto sus barrios. */
export function alternarZona(donde: Donde, zona: Zona): Donde {
  const puesta = estaPuesta(donde, zona);
  if (zona.clase === 'ciudad') return { zonas: [], ciudad: puesta ? null : zona.nombre };
  if (puesta) return quitarZona(donde, zona.nombre);
  const zonas = (donde.zonas ?? []).filter((z) => !mismoNombre(z, zona.nombre));
  if (zonas.length >= MAXIMO_DE_ZONAS) return donde;
  const deUnaSola = zonas.length === 0 || (Boolean(donde.ciudad) && mismoNombre(donde.ciudad ?? '', zona.ciudad));
  return { zonas: [...zonas, zona.nombre], ciudad: deUnaSola ? zona.ciudad : null };
}
