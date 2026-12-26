// Los papeles de un arriendo: el expediente (todo en un PDF o en un ZIP), las cartas guardadas, los avisos de cobro que se
// abrieron y anular un paz y salvo. Los dos roles tienen lo mismo, cada uno por su ruta.
import { api, type ArchivoSubida } from './cliente';
import type { RespuestaDeLaParte } from './mantenimiento';
import type { RolDePago } from './pagos';
import type { components } from './tipos.gen';

export type SeccionExpediente = components['schemas']['SeccionExpediente'];
export type VistaPreviaExpediente = components['schemas']['VistaPreviaExpedienteDto'];
export type Soporte = components['schemas']['SoporteDto'];
export type Soportes = components['schemas']['SoportesDto'];
export type TipoSoporte = components['schemas']['TipoSoporte'];
export type AvisosCobro = components['schemas']['AvisosCobroDto'];
export type MedioAvisoCobro = components['schemas']['MedioAvisoCobro'];
export type AnulacionPazYSalvo = components['schemas']['AnulacionPazYSalvoDto'];
export type MotivoAnulacionPazYSalvo = components['schemas']['MotivoAnulacionPazYSalvo'];

const contrato = (rol: RolDePago, contratoId: string) =>
  `${rol === 'arrendador' ? '' : '/inquilino'}/contratos/${encodeURIComponent(contratoId)}`;

// ---- Expediente ----

export interface FiltroExpediente {
  /** `null`: todas. */
  secciones: readonly SeccionExpediente[] | null;
  /** «AAAA-MM», o `null` si es todo. */
  desde: string | null;
  hasta: string | null;
}

const filtro = ({ secciones, desde, hasta }: FiltroExpediente) => {
  const partes = [
    secciones ? `secciones=${secciones.join(',')}` : null,
    desde ? `desde=${desde}` : null,
    hasta ? `hasta=${hasta}` : null,
  ].filter((p) => p !== null);
  return partes.length > 0 ? `?${partes.join('&')}` : '';
};

/** No cuenta para el límite por hora. */
export const previaDeExpediente = (rol: RolDePago, contratoId: string, f: FiltroExpediente) =>
  api.get<VistaPreviaExpediente>(
    `${contrato(rol, contratoId)}/expediente/vista-previa${filtro(f)}`,
  );

export const rutaExpediente = (
  rol: RolDePago,
  contratoId: string,
  formato: 'pdf' | 'zip',
  f: FiltroExpediente,
) => `${contrato(rol, contratoId)}/expediente/${formato}${filtro(f)}`;

// ---- Cartas guardadas ----

export const listarSoportes = (rol: RolDePago, contratoId: string) =>
  api.get<Soportes>(`${contrato(rol, contratoId)}/soportes`);

export const guardarSoporte = (
  rol: RolDePago,
  contratoId: string,
  datos: { tipo: TipoSoporte; titulo: string; fecha_documento: string },
  archivo: ArchivoSubida,
  clave: string,
) =>
  api.subirArchivo<Soporte>(`${contrato(rol, contratoId)}/soportes`, 'archivo', archivo, datos, {
    encabezados: { 'Idempotency-Key': clave },
  });

/** Solo quien lo subió. No se borra: queda el motivo. */
export const retirarSoporte = (
  rol: RolDePago,
  contratoId: string,
  soporteId: string,
  motivo: string,
) =>
  api.post<Soporte>(
    `${contrato(rol, contratoId)}/soportes/${encodeURIComponent(soporteId)}/retirar`,
    { motivo: motivo.trim() },
  );

// ---- Avisos de cobro (solo quien arrienda) ----

export const obtenerAvisosCobro = (contratoId: string) =>
  api.get<AvisosCobro>(`${contrato('arrendador', contratoId)}/avisos-cobro`);

/** Que se abrió el mensaje o la llamada. No dice que se envió ni que contestaron. */
export const anotarAvisoCobro = (contratoId: string, medio: MedioAvisoCobro, mes?: string) =>
  api.post(`${contrato('arrendador', contratoId)}/avisos-cobro`, {
    medio,
    ...(mes ? { mes } : {}),
  });

// ---- Anular un paz y salvo ----

const paz = (rol: RolDePago, contratoId: string, documentoId: string) =>
  `${contrato(rol, contratoId)}/paz-y-salvo/${encodeURIComponent(documentoId)}`;

/** Pedirlo no anula nada: sigue vigente hasta que lo acepten. */
export const pedirAnulacion = (
  contratoId: string,
  documentoId: string,
  motivo: MotivoAnulacionPazYSalvo,
  mensaje: string,
) =>
  api.post(`${paz('arrendador', contratoId, documentoId)}/pedir-anulacion`, {
    motivo,
    ...(mensaje.trim() ? { mensaje: mensaje.trim() } : {}),
  });

export const retirarAnulacion = (contratoId: string, documentoId: string) =>
  api.post(`${paz('arrendador', contratoId, documentoId)}/retirar-anulacion`);

export const responderAnulacion = (
  contratoId: string,
  documentoId: string,
  respuesta: RespuestaDeLaParte,
) => api.post(`${paz('inquilino', contratoId, documentoId)}/responder-anulacion`, { respuesta });
