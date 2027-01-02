// Acuerdos de pago: lo que se debe, dividido en cuotas. Lo propone cualquiera de los dos y no cambia nada hasta que el
// otro acepte. Las cuotas, las fechas y la suma las da el servidor.
import { api } from './cliente';
import type { RespuestaDeLaParte } from './mantenimiento';
import type { RolDePago } from './pagos';
import type { components } from './tipos.gen';

export type Acuerdo = components['schemas']['AcuerdoDto'];
export type AcuerdosDelContrato = components['schemas']['AcuerdosDelContratoDto'];
export type DeudaPorCubrir = components['schemas']['DeudaPorCubrirDto'];
export type Cubre = components['schemas']['CubreDto'];
export type PropuestaDeAcuerdo = components['schemas']['ProponerAcuerdoDto'];
export type VistaPreviaAcuerdo = components['schemas']['VistaPreviaAcuerdoDto'];
export type CuotaEscrita = components['schemas']['CuotaEscritaDto'];
export type DocumentoAcuerdo = components['schemas']['DocumentoAcuerdoDto'];

const base = (rol: RolDePago, contratoId: string) =>
  `${rol === 'arrendador' ? '' : '/inquilino'}/contratos/${encodeURIComponent(contratoId)}/acuerdos`;
const uno = (rol: RolDePago, contratoId: string, acuerdoId: string) =>
  `${base(rol, contratoId)}/${encodeURIComponent(acuerdoId)}`;

export const listarAcuerdos = (rol: RolDePago, contratoId: string) =>
  api.get<AcuerdosDelContrato>(base(rol, contratoId));

/** No guarda nada. */
export const previaDeAcuerdo = (
  rol: RolDePago,
  contratoId: string,
  propuesta: PropuestaDeAcuerdo,
) => api.post<VistaPreviaAcuerdo>(`${base(rol, contratoId)}/vista-previa`, propuesta);

/** Solo cabe una propuesta abierta: repetirla no crea dos. */
export const proponerAcuerdo = (
  rol: RolDePago,
  contratoId: string,
  propuesta: PropuestaDeAcuerdo,
  clave?: string,
) =>
  api.post<Acuerdo>(
    base(rol, contratoId),
    propuesta,
    ...(clave ? [{ encabezados: { 'Idempotency-Key': clave } }] : []),
  );

export const aceptarAcuerdo = (rol: RolDePago, contratoId: string, acuerdoId: string) =>
  api.post<Acuerdo>(`${uno(rol, contratoId, acuerdoId)}/aceptar`, { entiendo: true });

export const noAceptarAcuerdo = (rol: RolDePago, contratoId: string, acuerdoId: string) =>
  api.post<Acuerdo>(`${uno(rol, contratoId, acuerdoId)}/no-aceptar`);

export const retirarAcuerdo = (rol: RolDePago, contratoId: string, acuerdoId: string) =>
  api.post<Acuerdo>(`${uno(rol, contratoId, acuerdoId)}/retirar`);

/** Quien arrienda, con una cuota vencida, lo termina de una vez; si no, queda pedido. */
export const terminarAcuerdo = (rol: RolDePago, contratoId: string, acuerdoId: string) =>
  api.post<Acuerdo>(`${uno(rol, contratoId, acuerdoId)}/terminar`);

export const responderTerminar = (
  rol: RolDePago,
  contratoId: string,
  acuerdoId: string,
  respuesta: RespuestaDeLaParte,
) => api.post<Acuerdo>(`${uno(rol, contratoId, acuerdoId)}/terminar/respuesta`, { respuesta });

export const documentoDeAcuerdo = (rol: RolDePago, contratoId: string, acuerdoId: string) =>
  api.get<DocumentoAcuerdo>(`${uno(rol, contratoId, acuerdoId)}/documento`);
