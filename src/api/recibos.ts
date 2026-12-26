// Recibos y paz y salvo (N1-A). Los tipos son los GENERADOS desde el OpenAPI (ReciboRespuestaDto,
// PagoConReciboDto, ReciboEnListaDto, PazYSalvoRespuestaDto); aquí solo se les da un nombre corto.
// La url_firmada caduca y es sensible: nunca se guarda ni se registra; antes de descargar se pide el
// recurso de nuevo. Las listas que se guardan en la caché de consultas ya van sin ella (ver `sinUrl*`).

import { api } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { components } from './tipos.gen';

export type Recibo = components['schemas']['ReciboRespuestaDto'];
export type PagoConRecibo = ConServidorViejo<components['schemas']['PagoConReciboDto'], 'concepto'>;
export type ReciboEnLista = components['schemas']['ReciboEnListaDto'];
export type PazYSalvo = ConServidorViejo<
  components['schemas']['PazYSalvoRespuestaDto'],
  'alcance' | 'grupos' | 'anulacion'
>;

export type VistaPreviaPazYSalvo = ConServidorViejo<
  components['schemas']['VistaPreviaPazYSalvoDto'],
  'juegos_de_llaves_propuestos'
>;
export type GruposPazYSalvo = components['schemas']['GruposPazYSalvoDto'];
export type PedidoPazYSalvo = components['schemas']['EmitirPazYSalvoDto'];

/** Lo que se puede guardar en la caché de consultas: lo mismo, sin la URL firmada. */
export type ReciboVista = Omit<Recibo, 'url_firmada'>;
export type PagoConReciboVista = Omit<PagoConRecibo, 'recibo'> & {
  recibo: Omit<ReciboEnLista, 'url_firmada'> | null;
};
export type PazYSalvoVista = Omit<PazYSalvo, 'url_firmada'>;

export function sinUrlRecibo({ url_firmada: _url, ...vista }: Recibo): ReciboVista {
  return vista;
}

export function sinUrlPagoConRecibo(pago: PagoConRecibo): PagoConReciboVista {
  if (pago.recibo === null) return { ...pago, recibo: null };
  const { url_firmada: _url, ...recibo } = pago.recibo;
  return { ...pago, recibo };
}

export function sinUrlPazYSalvo({ url_firmada: _url, ...vista }: PazYSalvo): PazYSalvoVista {
  return vista;
}

const id = encodeURIComponent;

// ---- Arrendador ----

/** 409 PAGO_NO_APROBADO si el pago no está aprobado; si no tiene recibo, lo crea. 404 si es ajeno. */
export const obtenerRecibo = (pagoId: string) => api.get<Recibo>(`/pagos/${id(pagoId)}/recibo`);

/** El de un pago anulado, marcado «ANULADO», con el número y el código del original. Se arma al pedirlo. */
export const rutaReciboAnulado = (pagoId: string) => `/pagos/${id(pagoId)}/recibo/anulado/pdf`;
export const rutaMiReciboAnulado = (contratoId: string, pagoId: string) =>
  `/inquilino/contratos/${id(contratoId)}/pagos/${id(pagoId)}/recibo/anulado/pdf`;

/** Los pagos aprobados del contrato con su recibo (o null: se emite al pedirlo con `obtenerRecibo`). */
export const listarRecibosDeContrato = (contratoId: string) =>
  api.get<PagoConRecibo[]>(`/contratos/${id(contratoId)}/recibos`);

/** Del más reciente al más antiguo (orden del servidor). */
export const listarPazYSalvo = (contratoId: string) =>
  api.get<PazYSalvo[]>(`/contratos/${id(contratoId)}/paz-y-salvo`);

/** El servidor decide si procede (409 PAZ_Y_SALVO_NO_PROCEDE con `detalles.motivo`). */
export interface EmisionPazYSalvo {
  documento: PazYSalvo;
  /** true: 201, se emitió uno nuevo; false: 200, ya existía el de hoy. */
  creado: boolean;
}

/** Sin `pedido`, el de siempre: solo el arriendo. */
export async function emitirPazYSalvo(
  contratoId: string,
  pedido?: PedidoPazYSalvo,
): Promise<EmisionPazYSalvo> {
  const ruta = `/contratos/${id(contratoId)}/paz-y-salvo`;
  const respuesta = await (pedido
    ? api.postConEstado<PazYSalvo>(ruta, pedido)
    : api.postConEstado<PazYSalvo>(ruta));
  return { documento: respuesta.cuerpo, creado: respuesta.status === 201 };
}

/** Qué diría el completo si se creara ahora, o por qué no procede. No guarda nada. */
export const obtenerVistaPreviaPazYSalvo = (contratoId: string) =>
  api.get<VistaPreviaPazYSalvo>(`/contratos/${id(contratoId)}/paz-y-salvo/vista-previa`);

export const obtenerPazYSalvo = (contratoId: string, documentoId: string) =>
  api.get<PazYSalvo>(`/contratos/${id(contratoId)}/paz-y-salvo/${id(documentoId)}`);

// ---- Inquilino (rutas por contrato, bajo /inquilino/contratos/:id) ----

/** Solo los pagos APROBADOS, del más reciente al más antiguo; `recibo` es null si falta emitirlo. */
export const listarRecibos = (contratoId: string) =>
  api.get<PagoConRecibo[]>(`/inquilino/contratos/${id(contratoId)}/recibos`);

/** Si el recibo no existe todavía, el servidor lo crea. */
export const obtenerReciboInquilino = (contratoId: string, pagoId: string) =>
  api.get<Recibo>(`/inquilino/contratos/${id(contratoId)}/pagos/${id(pagoId)}/recibo`);

export const listarPazYSalvoInquilino = (contratoId: string) =>
  api.get<PazYSalvo[]>(`/inquilino/contratos/${id(contratoId)}/paz-y-salvo`);

export const obtenerPazYSalvoInquilino = (contratoId: string, documentoId: string) =>
  api.get<PazYSalvo>(`/inquilino/contratos/${id(contratoId)}/paz-y-salvo/${id(documentoId)}`);
