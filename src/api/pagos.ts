// Tipos de las respuestas de pagos: los GENERADOS desde el OpenAPI de producción (B0.6-A3 los describió:
// PagoRespuestaDto, PagoCreadoDto, PeriodoCuentaDto, enum MotivoRechazoPago). Aquí solo se les da un
// nombre corto; ya no se escriben a mano (B-57, parte de pagos).

import { api, type ArchivoSubida } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { components } from './tipos.gen';

export type MotivoRechazoPago = components['schemas']['MotivoRechazoPago'];
/** Un pago con su contrato, unidad, inmueble e inquilino: GET /pagos, /pagos/mios, /pagos/:id y aprobar/rechazar. */
export type PagoRespuesta = ConServidorViejo<
  components['schemas']['PagoRespuestaDto'],
  CamposNuevosDelPago
>;
/** El pago sin el bloque `contrato`: respuesta 201 de POST /pagos. */
export type PagoCreado = ConServidorViejo<
  components['schemas']['PagoCreadoDto'],
  CamposNuevosDelPago
>;
type CamposNuevosDelPago =
  | 'concepto'
  | 'resuelto_en'
  | 'situacion'
  | 'medio'
  | 'quien_anoto'
  | 'entregado_por'
  | 'recibido_por'
  | 'respuesta_inquilino'
  | 'respondido_en'
  | 'respondido_medio'
  | 'anulado_en'
  | 'motivo_anulacion'
  | 'mensaje_anulacion'
  | 'desacuerdo'
  | 'cobro_arreglo_id'
  | 'cuota_id'
  | 'descuento_del_mes_centavos';
export type SituacionPago = components['schemas']['SituacionPago'];
export type MedioPago = components['schemas']['MedioPago'];
export type ConceptoPago = components['schemas']['ConceptoPago'];
export type MotivoAnulacionPago = components['schemas']['MotivoAnulacionPago'];
export type Desacuerdo = components['schemas']['DesacuerdoDto'];
export type VersionDesacuerdo = components['schemas']['VersionDesacuerdoDto'];
export type TipoDesacuerdo = components['schemas']['TipoDesacuerdo'];
export type ResolucionDesacuerdo = components['schemas']['ResolucionDesacuerdo'];
export type CuerpoAnotarPago = components['schemas']['AnotarPagoDto'];
export type CuerpoAnularPago = components['schemas']['AnularPagoDto'];
export type CuerpoResponderPago = components['schemas']['ResponderPagoDto'];
/** El período que cubre el pago, tal como lo calcula el servidor (null si el cálculo no lo genera). */
export type PeriodoCuentaPago = components['schemas']['PeriodoCuentaDto'];
export type CuerpoRechazo = components['schemas']['RechazarPagoDto'];
export type EstadoPagoApi = PagoRespuesta['estado'];
/** Estados que se piden a GET /pagos?estado= (los mismos del pago). */
export type FiltroPagos = EstadoPagoApi;

// ---- Inquilino (E7-A) ----

export const listarMisPagos = (contratoId: string) =>
  api.get<PagoRespuesta[]>(`/pagos/mios?contratoId=${encodeURIComponent(contratoId)}`);

export interface DatosReporte {
  contratoId: string;
  /** "AAAA-MM-DD", primer día del mes. La app lo envía siempre que se paga un mes. */
  periodo: string | null;
  /** Lo que se paga si no es un mes: el saldo de antes, la parte de un arreglo o una cuota. */
  aparte?: { concepto: ConceptoPago; cobro_arreglo_id?: string; cuota_id?: string };
  montoCentavos: number;
  /** "AAAA-MM-DD". */
  fechaReportada: string;
  /** Solo en efectivo puede faltar. */
  comprobante: ArchivoSubida | null;
  medio?: MedioPago;
  /** A quién se la dio, si no fue a quien arrienda. */
  recibidoPor?: string;
  /** Cabecera Idempotency-Key: mismo contenido y misma clave devuelven el mismo pago. */
  claveIdempotencia: string;
}

/** POST /pagos multipart. Responde 201 con el pago (sin el bloque `contrato`). */
export const reportarPago = (datos: DatosReporte) =>
  api.subirArchivo<PagoCreado>(
    '/pagos',
    'comprobante',
    datos.comprobante,
    {
      contratoId: datos.contratoId,
      monto_centavos: String(datos.montoCentavos),
      fecha_reportada: datos.fechaReportada,
      ...(datos.periodo
        ? { periodo: datos.periodo }
        : (datos.aparte ?? { concepto: 'SALDO_ANTERIOR' })),
      ...(datos.medio ? { medio: datos.medio } : {}),
      ...(datos.recibidoPor ? { recibido_por: datos.recibidoPor } : {}),
    },
    { encabezados: { 'Idempotency-Key': datos.claveIdempotencia } },
  );

// ---- Arrendador (E7-B) ----

/** Los de un solo contrato (404 si es ajeno). */
export const listarPagosDeContrato = (contratoId: string, estado: FiltroPagos) =>
  api.get<PagoRespuesta[]>(
    `/pagos?contratoId=${encodeURIComponent(contratoId)}&estado=${estado}`,
  );

/** Todos los de un contrato, en cualquier estado: una sola petición. */
export const listarTodosLosPagosDeContrato = (contratoId: string) =>
  api.get<PagoRespuesta[]>(`/pagos?contratoId=${encodeURIComponent(contratoId)}`);

/** Sus pagos, del más reciente al más antiguo (orden del servidor). Sin filtro, todos los estados. */
export const listarPagos = (estado?: FiltroPagos) =>
  api.get<PagoRespuesta[]>(estado ? `/pagos?estado=${estado}` : '/pagos');

/** 404 si el pago es de otro arrendador. */
export const obtenerPago = (id: string) =>
  api.get<PagoRespuesta>(`/pagos/${encodeURIComponent(id)}`);

/** Sin cuerpo. 409 PAGO_YA_PROCESADO si el pago ya no está PENDIENTE. */
export const aprobarPago = (id: string) =>
  api.patch<PagoRespuesta>(`/pagos/${encodeURIComponent(id)}/aprobar`);

/**
 * El servidor admite rechazar sin cuerpo; la APP siempre manda el motivo (y el mensaje solo si lo
 * hay). `OTRO` exige mensaje (400 MENSAJE_REQUERIDO).
 */
export const rechazarPago = (id: string, cuerpo: CuerpoRechazo) =>
  api.patch<PagoRespuesta>(`/pagos/${encodeURIComponent(id)}/rechazar`, cuerpo);

/** Lo que ya le pagaron a quien arrienda, por cualquier medio. Nace aprobado y con recibo. */
export const anotarPago = (contratoId: string, cuerpo: CuerpoAnotarPago, clave: string) =>
  api.post<PagoRespuesta>(`/contratos/${encodeURIComponent(contratoId)}/pagos`, cuerpo, {
    encabezados: { 'Idempotency-Key': clave },
  });

/** Solo un pago aprobado. No se borra: el recibo queda «Anulado» y el mes vuelve a estar sin pagar. */
export const anularPago = (id: string, cuerpo: CuerpoAnularPago) =>
  api.post<PagoRespuesta>(`/pagos/${encodeURIComponent(id)}/anular`, cuerpo);

// ---- Lo que responde quien vive ahí ----

/** Solo un pago que anotó quien arrienda. No cambia la cuenta. */
export const responderPago = (id: string, cuerpo: CuerpoResponderPago) =>
  api.post<PagoRespuesta>(`/inquilino/pagos/${encodeURIComponent(id)}/respuesta`, cuerpo);

/** Solo para decir que sí. Cada uno se responde por aparte y devuelve cómo quedó. */
export const confirmarPagos = (contratoId: string, ids: readonly string[]) =>
  api.post<components['schemas']['PagoRespondidoDto'][]>(
    `/inquilino/contratos/${encodeURIComponent(contratoId)}/pagos/responder-varios`,
    { pago_ids: ids, respuesta: 'CONFIRMO' },
  );

/** No está de acuerdo con que se anulara. */
export const abrirDesacuerdoPago = (id: string, texto: string) =>
  api.post<PagoRespuesta>(
    `/inquilino/pagos/${encodeURIComponent(id)}/desacuerdo`,
    texto.trim() ? { texto: texto.trim() } : {},
  );

// ---- Desacuerdos (los dos roles) ----

export type RolDePago = 'arrendador' | 'inquilino';

const rutaDesacuerdo = (rol: RolDePago, id: string) =>
  `${rol === 'arrendador' ? '/pagos' : '/inquilino/pagos'}/${encodeURIComponent(id)}/desacuerdo`;

/** Texto, foto o los dos. */
export const agregarVersionPago = (
  rol: RolDePago,
  id: string,
  texto: string,
  foto: ArchivoSubida | null,
) =>
  api.subirArchivo<PagoRespuesta>(
    `${rutaDesacuerdo(rol, id)}/versiones`,
    'foto',
    foto,
    texto.trim() ? { texto: texto.trim() } : {},
  );

/** Cede quien puede: cada resolución es de un solo rol (409 RESOLUCION_NO_CORRESPONDE). */
export const resolverDesacuerdoPago = (
  rol: RolDePago,
  id: string,
  resolucion:
    | components['schemas']['ResolucionDelArrendador']
    | components['schemas']['ResolucionDelInquilino'],
) => api.post<PagoRespuesta>(`${rutaDesacuerdo(rol, id)}/resolver`, { resolucion });
