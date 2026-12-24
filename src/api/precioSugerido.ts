import { api } from './cliente';
import type { components } from './tipos.gen';

export type SolicitudPrecio = components['schemas']['SolicitarPrecioSugeridoDto'];
export type ComparableDeclarado = components['schemas']['ComparableDeclaradoDto'];
export type PrecioSugerido = components['schemas']['PrecioSugeridoRespuestaDto'];
export type TopeCanonUnidad = components['schemas']['TopeCanonUnidadDto'];

/** Solo del arrendador. No guarda nada. 429 si se pide muchas veces seguidas. */
export const pedirPrecioSugerido = (unidadId: string, datos: SolicitudPrecio) =>
  api.post<PrecioSugerido>(`/unidades/${encodeURIComponent(unidadId)}/precio-sugerido`, datos);

/** El canon máximo de una vivienda según su avalúo. Solo del arrendador. */
export const obtenerTopeCanon = (unidadId: string) =>
  api.get<TopeCanonUnidad>(`/unidades/${encodeURIComponent(unidadId)}/tope-canon`);
