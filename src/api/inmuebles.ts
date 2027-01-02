// Excepción documentada: faltan esquemas en OpenAPI (B-57). Los CUERPOS de petición salen de los DTO
// generados (tipos.gen.ts); las RESPUESTAS de /inmuebles no tienen esquema en el OpenAPI y se
// escriben a mano según rentcheck-backend (inmueble.service.ts y el modelo Prisma). Cuando el
// backend las publique, se reemplazan por los tipos generados.

import type { components } from './tipos.gen';
import { api, type ArchivoSubida } from './cliente';

export type DatosCrearInmueble = components['schemas']['CrearInmuebleDto'];
export type DatosActualizarInmueble = components['schemas']['ActualizarInmuebleDto'];
export type UsoPermitido = NonNullable<DatosCrearInmueble['uso_unidad_principal']>;
export type TipoUnidad = 'APARTAMENTO' | 'CASA' | 'LOCAL' | 'PARQUEADERO' | 'HABITACION';

/** Foto lista para subir: el selector solo entrega JPG o PNG. */
export interface ArchivoFoto extends ArchivoSubida {
  type: 'image/jpeg' | 'image/png';
}

export interface UnidadInmueble {
  id: string;
  inmueble_id: string;
  nombre: string;
  tipo: TipoUnidad;
  /** Decimal de Prisma: llega como texto ("58.5") o número; null en la unidad principal recién creada. */
  metros_cuadrados: string | number | null;
  numero_habitaciones: number | null;
  numero_banos: number | null;
  /** Centavos (entero). La unidad principal nace con 0. */
  canon_base_centavos: number;
  ocupantes_maximos: number | null;
  /** null: nadie lo ha dicho todavía. */
  acepta_mascotas: boolean | null;
  uso_permitido: UsoPermitido;
  /** URL firmada (expira en 1 hora) o null. Nunca se guarda. */
  foto_principal_url: string | null;
  creado_en: string;
}

export interface Inmueble {
  id: string;
  arrendador_id: string;
  direccion: string;
  ciudad: string;
  /** Los dos salen en el anuncio. La localidad llegó con el portal. */
  barrio?: string | null;
  localidad?: string | null;
  /** 1 a 6, o null si todas las unidades son comerciales. */
  estrato: number | null;
  /** null: nadie la ha dicho todavía. */
  matricula_inmobiliaria: string | null;
  /** Avalúo catastral en centavos y su año: opcionales, solo los ve el arrendador. */
  avaluo_catastral_centavos?: number | null;
  avaluo_anio?: number | null;
  /** URL firmada de la portada (expira en 1 hora) o null. Nunca la ruta interna ni se guarda. */
  foto_portada_url: string | null;
  creado_en: string;
  unidades: UnidadInmueble[];
}

export type DatosCrearUnidad = components['schemas']['CrearUnidadDto'];
export type DatosActualizarUnidad = components['schemas']['ActualizarUnidadDto'];

const conClave = (clave: string | undefined) => (clave ? [{ encabezados: { 'Idempotency-Key': clave } }] : []);

export const listarInmuebles = () => api.get<Inmueble[]>('/inmuebles');

export const obtenerInmueble = (id: string) =>
  api.get<Inmueble>(`/inmuebles/${encodeURIComponent(id)}`);

/** Con la misma clave no se crea dos veces. Un servidor de antes no la mira: la app además comprueba si ya quedó. */
export const crearInmueble = (datos: DatosCrearInmueble, clave?: string) =>
  api.post<Inmueble>('/inmuebles', datos, ...conClave(clave));

/** Solo los campos recibidos (el servidor deja el resto como está). */
export const actualizarInmueble = (id: string, cambios: DatosActualizarInmueble) =>
  api.patch<Inmueble>(`/inmuebles/${encodeURIComponent(id)}`, cambios);

/** Campo multipart "foto"; JPEG o PNG de hasta 10 MB. Responde el inmueble con la portada nueva. */
export const subirFotoPortada = (id: string, foto: ArchivoFoto) =>
  api.subirArchivo<Inmueble>(`/inmuebles/${encodeURIComponent(id)}/foto-portada`, 'foto', foto);

/** Responde el inmueble con foto_portada_url en null. */
export const quitarFotoPortada = (id: string) =>
  api.delete<Inmueble>(`/inmuebles/${encodeURIComponent(id)}/foto-portada`);

export interface ResultadoCrearConFoto {
  inmueble: Inmueble;
  /** false si el inmueble se creó pero la foto no se pudo subir. */
  fotoSubida: boolean;
  /** El error de la foto, para mostrarlo; solo si fotoSubida es false. */
  errorFoto?: unknown;
}

/**
 * Crea el inmueble y, si hay foto, la sube DESPUÉS (nunca en el mismo paso). Si crear falla, no se
 * intenta la foto y el error se propaga. Si la foto falla, el inmueble ya existe: no se lanza, se
 * devuelve con fotoSubida en false para que la pantalla avise y se pueda reintentar solo la foto.
 */
export async function crearInmuebleConFoto(
  datos: DatosCrearInmueble,
  foto?: ArchivoFoto,
  tipo?: TipoUnidad,
  clave?: string,
): Promise<ResultadoCrearConFoto> {
  return completarInmueble(await crearInmueble(datos, clave), foto, tipo);
}

/** Lo que sigue cuando el inmueble ya existe: el tipo de su unidad y la foto. */
export async function completarInmueble(
  creado: Inmueble,
  foto?: ArchivoFoto,
  tipo?: TipoUnidad,
): Promise<ResultadoCrearConFoto> {
  // El servidor crea la unidad como apartamento o local: una casa o un parqueadero se dice después. Si no se puede, el
  // inmueble queda y el tipo se cambia en sus datos.
  const principal = creado.unidades?.at(0);
  if (tipo && principal) await actualizarUnidad(creado.id, principal.id, { tipo }).catch(() => undefined);
  if (!foto) return { inmueble: creado, fotoSubida: true };
  try {
    const conFoto = await subirFotoPortada(creado.id, foto);
    return { inmueble: conFoto, fotoSubida: true };
  } catch (errorFoto) {
    return { inmueble: creado, fotoSubida: false, errorFoto };
  }
}

const rutaUnidades = (inmuebleId: string) =>
  `/inmuebles/${encodeURIComponent(inmuebleId)}/unidades`;

export const crearUnidad = (inmuebleId: string, datos: DatosCrearUnidad, clave?: string) =>
  api.post<UnidadInmueble>(rutaUnidades(inmuebleId), datos, ...conClave(clave));

/** Solo los campos que cambian. */
export const actualizarUnidad = (
  inmuebleId: string,
  unidadId: string,
  cambios: DatosActualizarUnidad,
) =>
  api.patch<UnidadInmueble>(`${rutaUnidades(inmuebleId)}/${encodeURIComponent(unidadId)}`, cambios);

export const eliminarUnidad = (inmuebleId: string, unidadId: string) =>
  api.delete<UnidadInmueble>(`${rutaUnidades(inmuebleId)}/${encodeURIComponent(unidadId)}`);

/** Campo multipart "foto"; responde la unidad con foto_principal_url firmada. */
export const subirFotoUnidad = (inmuebleId: string, unidadId: string, foto: ArchivoFoto) =>
  api.subirArchivo<UnidadInmueble>(
    `${rutaUnidades(inmuebleId)}/${encodeURIComponent(unidadId)}/foto-principal`,
    'foto',
    foto,
  );

/** 409 si tiene unidades (texto) o documentos (INMUEBLE_CON_DOCUMENTOS). */
export const eliminarInmueble = (id: string) =>
  api.delete<Inmueble>(`/inmuebles/${encodeURIComponent(id)}`);
