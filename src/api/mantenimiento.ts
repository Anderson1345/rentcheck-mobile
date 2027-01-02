// Solicitudes de mantenimiento del inquilino (E8-A). Los tipos son los GENERADOS desde el OpenAPI
// (B0.6-A4 describió SolicitudCreadaDto, SolicitudInquilinoDto, SolicitudArrendadorDto y los enums);
// aquí solo se les da un nombre corto. Rutas del inquilino bajo /inquilino/solicitudes; el alias
// obsoleto /solicitudes-mantenimiento/mias NO se usa.

import { api, type ArchivoSubida, TIMEOUT_SUBIDA_VIDEO_MS } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { components } from './tipos.gen';
import { TAMANO_MAXIMO_ADJUNTO_BYTES, type AdjuntoElegido } from '../utilidades/adjuntoSolicitud';

export type UrgenciaSolicitud = components['schemas']['UrgenciaMantenimiento'];
export type EstadoSolicitud = components['schemas']['EstadoSolicitudMantenimiento'];
export type TipoAdjunto = components['schemas']['TipoAdjunto'];
/** Una solicitud como la ve el inquilino (lista y detalle): sin unidad ni inmueble. */
export type SolicitudInquilino = ConServidorViejo<
  components['schemas']['SolicitudInquilinoDto'],
  CamposNuevosDelArreglo
>;
/** Respuesta 201 de POST /solicitudes-mantenimiento. */
export type SolicitudCreada = ConServidorViejo<
  components['schemas']['SolicitudCreadaDto'],
  CamposNuevosDelArreglo
>;
/** Un servidor anterior a la etapa 4 no los manda. */
type CamposNuevosDelArreglo =
  | 'resuelta_en'
  | 'titulo'
  | 'contrato_id'
  | 'pedida_por'
  | 'anotada_por'
  | 'pedida_el'
  | 'visita_en'
  | 'visita_franja'
  | 'respuesta_inquilino'
  | 'respondida_en'
  | 'veces_reabierta'
  | 'dias_que_tomo';
/** Una solicitud como la ve el arrendador: con su unidad, inmueble e inquilino (E8-B). */
export type SolicitudArrendador = ConServidorViejo<
  components['schemas']['SolicitudArrendadorDto'],
  CamposNuevosDelArreglo | 'costo_centavos' | 'lo_arreglo_nombre' | 'lo_arreglo_telefono'
>;

export type SeguimientoArreglo = components['schemas']['SeguimientoArregloDto'];
export type TipoSeguimiento = components['schemas']['TipoSeguimientoArreglo'];
/** Perdonar lo que faltaba llegó con el portal. */
export type CobroArreglo = ConServidorViejo<
  components['schemas']['CobroArregloDto'],
  'perdonado_centavos' | 'perdonado_en'
>;
export type FranjaVisita = components['schemas']['FranjaVisita'];
export type RespuestaDeLaParte = components['schemas']['RespuestaDeLaParte'];
export type VistaPreviaDescuento = components['schemas']['VistaPreviaDescuentoDto'];
type Anotar = components['schemas']['AnotarArregloDto'];
/** Con valor por defecto en el servidor: se mandan solo si la persona los vio. */
export type CuerpoAnotarArreglo = Omit<Anotar, 'urgencia' | 'pedida_por'> &
  Partial<Pick<Anotar, 'urgencia' | 'pedida_por'>>;
export type CuerpoCambiarArreglo = components['schemas']['CambiarArregloDto'];

/** Lo que solo trae el detalle. Con un servidor anterior no viene: la pantalla se queda en lo de siempre. */
interface DelDetalle {
  /** Del más viejo al más nuevo. */
  seguimientos?: SeguimientoArreglo[];
  cobros?: CobroArreglo[];
  base_legal?: string[];
}
export type DetalleArrendador = SolicitudArrendador & DelDetalle;
export type DetalleInquilino = SolicitudInquilino & DelDetalle;

/** Las solicitudes del contrato indicado, de la más reciente a la más antigua (orden del servidor). */
export const listarMisSolicitudes = (contratoId: string) =>
  api.get<SolicitudInquilino[]>(
    `/inquilino/solicitudes?contratoId=${encodeURIComponent(contratoId)}`,
  );

/** 404 si es de otro inquilino o su unidad no tiene un contrato suyo vinculado. */
export const obtenerMiSolicitud = (id: string) =>
  api.get<DetalleInquilino>(`/inquilino/solicitudes/${encodeURIComponent(id)}`);

export const MENSAJE_ADJUNTO_GRANDE = 'El archivo es demasiado grande (máximo 20 MB).';
export const MENSAJE_ADJUNTO_ILEGIBLE = 'No pudimos leer el archivo. Elígelo de nuevo.';

export interface DatosSolicitud {
  unidadId: string;
  descripcion: string;
  urgencia: UrgenciaSolicitud;
  /** Un solo adjunto, ya preparado (la foto reducida o el video tal cual); null si no hay. */
  adjunto: AdjuntoElegido | null;
  /** Cabecera Idempotency-Key: mismo contenido y misma clave devuelven la misma solicitud. */
  claveIdempotencia: string;
  /** Bytes enviados y totales (solo con adjunto). */
  alProgreso?: (enviados: number, totales: number) => void;
  /** Para que la persona cancele el envío. */
  senal?: AbortSignal;
}

/**
 * POST /solicitudes-mantenimiento (multipart). El plazo de un video es de 180 s; el de una foto o el
 * de una solicitud sin adjunto, el de siempre.
 */
export const crearSolicitud = (datos: DatosSolicitud) =>
  api.subirArchivo<SolicitudCreada>(
    '/solicitudes-mantenimiento',
    'adjunto',
    datos.adjunto,
    { unidadId: datos.unidadId, descripcion: datos.descripcion, urgencia: datos.urgencia },
    {
      encabezados: { 'Idempotency-Key': datos.claveIdempotencia },
      tamanoMaximo: TAMANO_MAXIMO_ADJUNTO_BYTES,
      mensajes: { grande: MENSAJE_ADJUNTO_GRANDE, ilegible: MENSAJE_ADJUNTO_ILEGIBLE },
      tiempo: datos.adjunto?.tipo === 'VIDEO' ? TIMEOUT_SUBIDA_VIDEO_MS : undefined,
      alProgreso: datos.alProgreso,
      senal: datos.senal,
    },
  );

// ---- Arrendador (E8-B) ----

export interface FiltrosSolicitudes {
  estado?: EstadoSolicitud;
  urgencia?: UrgenciaSolicitud;
  unidadId?: string;
}

/**
 * GET /solicitudes-mantenimiento. Solo se manda el filtro que viene. Sin paginación (B-72): trae
 * todas las del arrendador, de la más reciente a la más antigua (orden del servidor).
 */
export function listarSolicitudes(filtros: FiltrosSolicitudes = {}) {
  const partes: string[] = [];
  if (filtros.estado) partes.push(`estado=${encodeURIComponent(filtros.estado)}`);
  if (filtros.urgencia) partes.push(`urgencia=${encodeURIComponent(filtros.urgencia)}`);
  if (filtros.unidadId) partes.push(`unidadId=${encodeURIComponent(filtros.unidadId)}`);
  const consulta = partes.length > 0 ? `?${partes.join('&')}` : '';
  return api.get<SolicitudArrendador[]>(`/solicitudes-mantenimiento${consulta}`);
}

/** 404 si la solicitud es de otro arrendador. */
export const obtenerSolicitud = (id: string) =>
  api.get<DetalleArrendador>(`/solicitudes-mantenimiento/${encodeURIComponent(id)}`);

/** PENDIENTE → EN_PROCESO o RESUELTO; EN_PROCESO → RESUELTO. Otra cosa: 409 TRANSICION_INVALIDA. */
export const cambiarEstadoSolicitud = (
  id: string,
  estado: 'EN_PROCESO' | 'RESUELTO',
  /** Al terminar: cuánto costó y quién lo arregló. Solo lo ve quien arrienda. */
  datos: Pick<
    CuerpoCambiarArreglo,
    'costo_centavos' | 'lo_arreglo_nombre' | 'lo_arreglo_telefono'
  > = {},
) =>
  api.patch<SolicitudArrendador>(`/solicitudes-mantenimiento/${encodeURIComponent(id)}/estado`, {
    estado,
    ...datos,
  });

// ---- Etapa 4: visita, costo, notas y quién paga ----

export type RolArreglo = 'arrendador' | 'inquilino';
const arreglo = (rol: RolArreglo, id: string) =>
  `${rol === 'arrendador' ? '/solicitudes-mantenimiento' : '/inquilino/solicitudes'}/${encodeURIComponent(id)}`;

/** Lo que no llega queda como estaba y `null` lo quita. */
export const cambiarArreglo = (id: string, cuerpo: CuerpoCambiarArreglo) =>
  api.patch<DetalleArrendador>(arreglo('arrendador', id), cuerpo);

/** Uno propio o que pidieron de palabra. Con `resuelta_el` entra ya terminado. */
export const anotarArreglo = (contratoId: string, cuerpo: CuerpoAnotarArreglo, clave: string) =>
  api.post<DetalleArrendador>(`/contratos/${encodeURIComponent(contratoId)}/arreglos`, cuerpo, {
    encabezados: { 'Idempotency-Key': clave },
  });

/** Solo se agrega: nada se cambia ni se borra. */
export const agregarSeguimiento = (
  rol: RolArreglo,
  id: string,
  { tipo, texto, archivo }: { tipo: TipoSeguimiento; texto: string; archivo: ArchivoSubida | null },
  clave: string,
) =>
  api.subirArchivo<DetalleArrendador | DetalleInquilino>(
    `${arreglo(rol, id)}/seguimientos`,
    'archivo',
    archivo,
    { tipo, ...(texto.trim() ? { texto: texto.trim() } : {}) },
    { encabezados: { 'Idempotency-Key': clave } },
  );

/** `SIGUE_DANADO` pide texto o foto y lo vuelve a poner en camino. */
export const responderArreglo = (
  id: string,
  respuesta: components['schemas']['RespuestaArreglo'],
  texto = '',
  foto: ArchivoSubida | null = null,
) =>
  api.subirArchivo<DetalleInquilino>(`${arreglo('inquilino', id)}/respuesta`, 'foto', foto, {
    respuesta,
    ...(texto.trim() ? { texto: texto.trim() } : {}),
  });

/** Que quien vive ahí pague una parte. No es deuda hasta que acepte. */
export const proponerCobro = (id: string, valorCentavos: number, motivo: string) =>
  api.post<DetalleArrendador>(`${arreglo('arrendador', id)}/cobros`, {
    valor_centavos: valorCentavos,
    motivo: motivo.trim(),
  });

/** Quien vive ahí lo pagó y pide que se lo descuenten del arriendo. */
export const pedirDescuento = (
  id: string,
  valorCentavos: number,
  motivo: string,
  factura: ArchivoSubida,
) =>
  api.subirArchivo<DetalleInquilino>(`${arreglo('inquilino', id)}/cobros`, 'factura', factura, {
    valor_centavos: String(valorCentavos),
    ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
  });

/** Cómo se descontaría, mes por mes. No guarda nada. */
export const obtenerVistaPreviaDescuento = (id: string, valorCentavos: number) =>
  api.get<VistaPreviaDescuento>(
    `${arreglo('inquilino', id)}/cobros/vista-previa?valor_centavos=${valorCentavos}`,
  );

const cobro = (rol: RolArreglo, id: string, cobroId: string) =>
  `${arreglo(rol, id)}/cobros/${encodeURIComponent(cobroId)}`;
type Detalle = DetalleArrendador | DetalleInquilino;

/** Solo la otra parte: 409 RESPONDE_LA_OTRA_PARTE. */
export const responderCobro = (
  rol: RolArreglo,
  id: string,
  cobroId: string,
  respuesta: RespuestaDeLaParte,
) => api.post<Detalle>(`${cobro(rol, id, cobroId)}/respuesta`, { respuesta });

export const retirarCobro = (rol: RolArreglo, id: string, cobroId: string) =>
  api.post<Detalle>(`${cobro(rol, id, cobroId)}/retirar`);

/** Que ya no se descuente lo que falta. Lo pide cualquiera y responde el otro. */
export const pedirQuitarDescuento = (rol: RolArreglo, id: string, cobroId: string) =>
  api.post<Detalle>(`${cobro(rol, id, cobroId)}/quitar-descuento`);

export const responderQuitarDescuento = (
  rol: RolArreglo,
  id: string,
  cobroId: string,
  respuesta: RespuestaDeLaParte,
) => api.post<Detalle>(`${cobro(rol, id, cobroId)}/quitar-descuento/respuesta`, { respuesta });
