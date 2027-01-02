// Las direcciones del portal, en un solo lugar. Las públicas (grupo «(portal)») abren con o sin sesión; las demás son del
// grupo de cada rol.
import type { Href } from 'expo-router';

import type { RolDeConversacion } from '../api/conversaciones';

const h = (pathname: string, params: Record<string, string> = {}) => ({ pathname, params }) as unknown as Href;
const limpio = (codigo: string) => encodeURIComponent(codigo);

// ---- Públicas ----
export const RUTA_BUSCAR = '/buscar' as Href;
export const RUTA_FILTROS = '/filtros' as Href;
export const RUTA_DECIRLO = '/decirlo' as Href;
export const RUTA_AVISAME = '/avisame' as Href;
/** Como texto: también es a donde se vuelve después de crear la cuenta. */
export const caminoAnuncio = (codigo: string, pantalla?: 'fotos' | 'historia' | 'preguntar' | 'reportar'): string =>
  `/anuncio/${limpio(codigo)}${pantalla ? `/${pantalla}` : ''}`;
export const rutaAnuncio = (codigo: string, pantalla?: 'fotos' | 'historia' | 'preguntar' | 'reportar') =>
  caminoAnuncio(codigo, pantalla) as Href;
export const rutaComparar = (a: string, b: string) => h('/comparar', { a, b });

// ---- Quien busca ----
/** La pestaña: con sesión no se usa la pública. */
export const RUTA_PESTANA_BUSCAR = '/buscar-arriendo' as Href;
export const RUTA_GUARDADOS = '/guardados' as Href;
export const RUTA_MENSAJES = '/mensajes' as Href;
export const RUTA_MIS_BUSQUEDAS = '/mis-busquedas' as Href;

// ---- Quien arrienda ----
/** `faltan`: qué falta; `previa`: así lo verán. */
export const rutaPublicar = (inmuebleId: string, unidadId: string, paso: 'faltan' | 'previa') =>
  h(`/inmueble/[id]/unidad/[unidadId]/${paso === 'faltan' ? 'publicar' : 'vista-previa'}`, { id: inmuebleId, unidadId });
export const rutaMiAnuncio = (
  anuncioId: string,
  pantalla?: 'publicado' | 'compartir' | 'letrero' | 'textos' | 'quitar',
) => h(`/mi-anuncio/[id]${pantalla ? `/${pantalla}` : ''}`, { id: anuncioId });
export const RUTA_MIS_ANUNCIOS = '/mis-anuncios' as Href;
export const rutaInteresados = (anuncioId?: string) => h('/interesados', anuncioId ? { anuncio: anuncioId } : {});

// ---- Los dos ----
export const rutaCharla = (
  rol: RolDeConversacion,
  id: string,
  pantalla?: 'visita' | 'proponer' | 'contrato',
) => h(`/${rol === 'arrendador' ? 'interesado' : 'charla'}/[id]${pantalla ? `/${pantalla}` : ''}`, { id });
export const rutaBloqueados = (rol: RolDeConversacion) =>
  (rol === 'arrendador' ? '/bloqueados' : '/mis-bloqueados') as Href;
