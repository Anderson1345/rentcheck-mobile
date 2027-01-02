// El portal para quien busca (BK3, secciones 2, 3 y 7). Buscar y ver un anuncio no piden sesión; con la de quien busca, el
// anuncio trae además `contigo`. Las direcciones de las fotos vencen: nunca se guardan.
import { api } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];

/**
 * Lo que trae el servidor siguiente y este todavía no: «Con historia» y «Nuevo aquí» salen solo si vienen, y el espacio de
 * cada foto también.
 */
interface DelServidorSiguiente {
  con_historia?: boolean | null;
  publicado_en?: string | null;
}
export type FotoPublica = Esquemas['AnuncioPublicoDto']['fotos'][number] & { espacio?: string | null };
export type AnuncioPublico = Omit<Esquemas['AnuncioPublicoDto'], 'fotos'> & { fotos: FotoPublica[] } & DelServidorSiguiente;
export type AnuncioDetalle = Omit<Esquemas['AnuncioDetalleDto'], 'fotos'> & { fotos: FotoPublica[] } & DelServidorSiguiente;
export type AlMes = Esquemas['AnuncioPublicoDto']['al_mes'];
export type RenglonAlMes = AlMes['renglones'][number];
export type PaginaDeAnuncios = Omit<Esquemas['PaginaDeAnunciosDto'], 'items'> & { items: AnuncioPublico[] };
export type Zonas = Esquemas['ZonasDto'];
export type Comparacion = Omit<Esquemas['ComparacionDto'], 'a' | 'b'> & { a: AnuncioPublico; b: AnuncioPublico };
export type HistoriaDelLugar = Esquemas['HistoriaDelLugarDto'];
export type OrdenBusqueda = Esquemas['OrdenBusqueda'];
export type AnuncioGuardado = Omit<Esquemas['AnuncioGuardadoDto'], 'anuncio'> & { anuncio: AnuncioPublico | null };
export type BusquedaGuardada = Esquemas['BusquedaGuardadaDto'];
export type FrecuenciaBusqueda = Esquemas['FrecuenciaBusqueda'];
export type Entendido = Esquemas['EntendidoDto'];
export type MotivoReporte = Esquemas['MotivoReporteAnuncio'];
export type ReporteHecho = Esquemas['ReporteHechoDto'];

/** Lo que se puede pedir al buscar. Lo que no está puesto, o está en null, da igual: nunca se manda en la dirección. */
export type Filtros = Esquemas['FiltrosPortalDto'];
export type CambiosDeBusqueda = Esquemas['CambiarBusquedaDto'];

const de = (codigo: string) => `/portal/anuncios/${encodeURIComponent(codigo)}`;

/** Los filtros como los espera la dirección: las zonas se repiten y lo vacío no va. */
export function consultaDe(filtros: Filtros & { orden?: OrdenBusqueda; cursor?: string | null }): string {
  const partes: string[] = [];
  for (const [clave, valor] of Object.entries(filtros)) {
    const valores: unknown[] = Array.isArray(valor) ? valor : [valor];
    for (const v of valores) {
      if (v === undefined || v === null || v === '') continue;
      partes.push(`${clave}=${encodeURIComponent(String(v))}`);
    }
  }
  return partes.length > 0 ? `?${partes.join('&')}` : '';
}

/** De a 20. Con el `siguiente_cursor` de la anterior, la página que sigue. */
export const buscarAnuncios = (filtros: Filtros, orden: OrdenBusqueda = 'NUEVOS', cursor?: string | null) =>
  api.get<PaginaDeAnuncios>(`/portal/anuncios${consultaDe({ ...filtros, orden, cursor })}`);

export const obtenerZonas = (ciudad?: string) =>
  api.get<Zonas>(`/portal/zonas${ciudad ? `?ciudad=${encodeURIComponent(ciudad)}` : ''}`);

export const obtenerAnuncio = (codigo: string) => api.get<AnuncioDetalle>(de(codigo));

export const obtenerHistoriaDelLugar = (codigo: string) => api.get<HistoriaDelLugar>(`${de(codigo)}/historia`);

export const compararAnuncios = (a: string, b: string) =>
  api.get<Comparacion>(`/portal/comparar?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);

// ---- Con la cuenta de quien busca ----

export const listarGuardados = () => api.get<AnuncioGuardado[]>('/inquilino/guardados');
/** Repetirlo no hace nada. */
export const guardarAnuncio = (codigo: string) =>
  api.post<Esquemas['SiEstaGuardadoDto']>(`/inquilino/guardados/${encodeURIComponent(codigo)}`);
export const quitarGuardado = (codigo: string) =>
  api.delete<Esquemas['SiEstaGuardadoDto']>(`/inquilino/guardados/${encodeURIComponent(codigo)}`);

export const listarBusquedas = () => api.get<BusquedaGuardada[]>('/inquilino/busquedas');
/** Guardar otra vez lo mismo deja una sola. */
export const guardarBusqueda = (datos: Esquemas['GuardarBusquedaDto']) =>
  api.post<BusquedaGuardada>('/inquilino/busquedas', datos);
/** Lo que no va queda como estaba y `null` quita ese filtro. */
export const cambiarBusqueda = (id: string, cambios: CambiosDeBusqueda) =>
  api.patch<BusquedaGuardada>(`/inquilino/busquedas/${encodeURIComponent(id)}`, cambios);
export const borrarBusqueda = (id: string) => api.delete<void>(`/inquilino/busquedas/${encodeURIComponent(id)}`);

/** De las palabras de la persona a los filtros. No busca ni guarda nada. */
export const entenderBusqueda = (texto: string) => api.post<Entendido>('/portal/entender', { texto });

/** Uno por persona y anuncio: repetirlo cambia el motivo del que ya hizo. */
export const reportarAnuncio = (codigo: string, datos: Esquemas['ReportarAnuncioDto']) =>
  api.post<ReporteHecho>(`${de(codigo)}/reportar`, datos);

/** Bloquear a quien publicó, sin haber conversado. */
export const bloquearDesdeAnuncio = (codigo: string) => api.post<Esquemas['BloqueoDto']>(`${de(codigo)}/bloqueo`);
export const desbloquearDesdeAnuncio = (codigo: string) =>
  api.delete<Esquemas['BloqueoDto']>(`${de(codigo)}/bloqueo`);

