// Los anuncios de quien arrienda (BK3, sección 1). El precio, las fotos y los datos salen siempre de la ficha: aquí solo se
// escriben el título y la descripción.
import { api } from './cliente';
import type { AnuncioPublico } from './portal';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type AnuncioPropio = Esquemas['AnuncioPropioDto'];
export type AnuncioDeUnidad = Esquemas['AnuncioDeUnidadDto'];
export type SituacionAnuncio = Esquemas['SituacionAnuncio'];
export type MotivoCierreAnuncio = Esquemas['MotivoCierreAnuncio'];
export type FaltaParaPublicar = Esquemas['FaltaParaPublicar'];
export type FotoQueNoSale = Esquemas['FotoQueNoSaleDto'];
export type RazonFotoNoSale = Esquemas['RazonFotoNoSale'];
export type TextosDelAnuncio = Esquemas['TextosDelAnuncioDto'];
export type Demanda = Esquemas['DemandaDto'];
export type RevisionDelAnuncio = Esquemas['RevisionDelAnuncioDto'];

const deUnidad = (inmuebleId: string, unidadId: string) =>
  `/inmuebles/${encodeURIComponent(inmuebleId)}/unidades/${encodeURIComponent(unidadId)}/anuncio`;
const de = (id: string) => `/anuncios/${encodeURIComponent(id)}`;

/** El anuncio de una unidad, si lo hay, y qué falta para publicar. */
export const obtenerAnuncioDeUnidad = (inmuebleId: string, unidadId: string) =>
  api.get<AnuncioDeUnidad>(deUnidad(inmuebleId, unidadId));

/** Tal como lo ve quien busca, aunque no esté publicado (entonces `codigo` viene vacío). */
export const obtenerVistaPrevia = (inmuebleId: string, unidadId: string) =>
  api.get<AnuncioPublico>(`${deUnidad(inmuebleId, unidadId)}/vista-previa`);

export const publicarAnuncio = (inmuebleId: string, unidadId: string, textos: TextosDelAnuncio, clave: string) =>
  api.post<AnuncioPropio>(deUnidad(inmuebleId, unidadId), textos, { encabezados: { 'Idempotency-Key': clave } });

/** No hay una ruta para uno solo: se busca por su id en esta lista. También trae los cerrados. */
export const listarAnuncios = () => api.get<AnuncioPropio[]>('/anuncios');

/** Solo cambia lo que va; `null` lo borra. */
export const cambiarTextos = (id: string, textos: TextosDelAnuncio) => api.patch<AnuncioPropio>(de(id), textos);
export const pausarAnuncio = (id: string) => api.post<AnuncioPropio>(`${de(id)}/pausar`);
export const activarAnuncio = (id: string) => api.post<AnuncioPropio>(`${de(id)}/activar`);
export const confirmarSigueLibre = (id: string) => api.post<AnuncioPropio>(`${de(id)}/sigue-libre`);
/** No se deshace: cierra sus conversaciones y cancela las visitas. */
export const quitarAnuncio = (id: string) => api.post<AnuncioPropio>(`${de(id)}/quitar`);
/** Una sola vez en cada revisión. */
export const explicarAnuncio = (id: string, texto: string) =>
  api.post<RevisionDelAnuncio>(`${de(id)}/explicacion`, { texto });
export const obtenerDemanda = (id: string) => api.get<Demanda>(`${de(id)}/demanda`);

/** Se baja con la sesión (ver utilidades/documentos.ts). */
export const rutaLetrero = (id: string, conPrecio: boolean) => `${de(id)}/letrero.pdf?precio=${conPrecio ? 'si' : 'no'}`;
