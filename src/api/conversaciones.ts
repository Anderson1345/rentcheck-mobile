// Las conversaciones del portal, para los dos roles (BK3, secciones 4 a 7). Cada rol tiene sus rutas y su forma; lo que
// hacen igual va una sola vez, con el rol. La dirección y el celular de la otra persona vienen aquí y no se guardan en
// ninguna otra parte (R35).
import { api } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type RolDeConversacion = 'arrendador' | 'inquilino';
/** La de quien busca y la de quien arrienda. */
export type ConversacionBusca = Esquemas['ConversacionDeQuienBuscaDto'];
export type ConversacionArrienda = Esquemas['ConversacionDeQuienArriendaDto'];
export type DetalleBusca = Esquemas['DetalleDeQuienBuscaDto'];
export type DetalleArrienda = Esquemas['DetalleDeQuienArriendaDto'];
export interface Conversacion {
  inquilino: ConversacionBusca;
  arrendador: ConversacionArrienda;
}
export interface DetalleConversacion {
  inquilino: DetalleBusca;
  arrendador: DetalleArrienda;
}
export interface PaginaDeConversaciones {
  inquilino: Esquemas['PaginaDeQuienBuscaDto'];
  arrendador: Esquemas['PaginaDeQuienArriendaDto'];
}
export type Mensaje = Esquemas['MensajeDto'];
export type QueToca = Esquemas['QueTocaConversacion'];
export type EstadoConversacion = Esquemas['EstadoConversacion'];
export type MotivoCierreConversacion = Esquemas['MotivoCierreConversacion'];
export type EstadoVisita = Esquemas['EstadoVisita'];
export type VisitaBusca = Esquemas['VisitaDeQuienBuscaDto'];
export type VisitaArrienda = Esquemas['VisitaDeQuienArriendaDto'];
export type Presentacion = Esquemas['PresentacionDto'];
export type DatosPreguntar = Esquemas['PreguntarDto'];
export type ContratoLleno = Esquemas['ContratoLlenoDto'];
export type ContratoPorAceptar = Esquemas['ContratoPorAceptarDto'];
export type Bloqueo = Esquemas['BloqueoPropioDto'];

const raiz = (rol: RolDeConversacion) => (rol === 'arrendador' ? '/conversaciones' : '/inquilino/conversaciones');
const una = (rol: RolDeConversacion, id: string) => `${raiz(rol)}/${encodeURIComponent(id)}`;
const visita = (rol: RolDeConversacion, id: string, visitaId: string) =>
  `${una(rol, id)}/visitas/${encodeURIComponent(visitaId)}`;
const conClave = (clave: string) => ({ encabezados: { 'Idempotency-Key': clave } });
const consulta = (partes: Record<string, string | null | undefined>) => {
  const puestas = Object.entries(partes).flatMap(([k, v]) => (v ? [`${k}=${encodeURIComponent(v)}`] : []));
  return puestas.length > 0 ? `?${puestas.join('&')}` : '';
};

/** Abre la conversación. Una por persona y anuncio: 409 YA_PREGUNTASTE dice cuál es la que ya hay. */
export const preguntar = (codigo: string, datos: DatosPreguntar, clave: string) =>
  api.post<ConversacionBusca>(`/portal/anuncios/${encodeURIComponent(codigo)}/preguntar`, datos, conClave(clave));

/** De a 30. `anuncioId` solo sirve a quien arrienda. */
export const listarConversaciones = <R extends RolDeConversacion>(
  rol: R,
  { estado, cursor, anuncioId }: { estado?: EstadoConversacion; cursor?: string | null; anuncioId?: string } = {},
) =>
  api.get<PaginaDeConversaciones[R]>(
    `${raiz(rol)}${consulta({ estado, cursor, anuncio_id: rol === 'arrendador' ? anuncioId : undefined })}`,
  );

/**
 * Sin nada, los últimos 30 mensajes. `cursor`: los de más atrás. `despuesDe`: los que llegaron después de ese, para traer lo
 * nuevo sin volver a pedir todo. Leerla no la marca como leída.
 */
export const obtenerConversacion = <R extends RolDeConversacion>(
  rol: R,
  id: string,
  { cursor, despuesDe }: { cursor?: string | null; despuesDe?: string | null } = {},
) => api.get<DetalleConversacion[R]>(`${una(rol, id)}${consulta({ cursor, despues_de: despuesDe })}`);

export const escribirMensaje = (rol: RolDeConversacion, id: string, texto: string, clave: string) =>
  api.post<Mensaje>(`${una(rol, id)}/mensajes`, { texto }, conClave(clave));
/** `hasta`: el último que se alcanzó a ver. */
export const marcarLeida = <R extends RolDeConversacion>(rol: R, id: string, hasta?: string) =>
  api.post<Conversacion[R]>(`${una(rol, id)}/leida`, hasta ? { hasta } : {});
/** El celular de mi cuenta, solo en esta conversación. No se puede deshacer. */
export const compartirWhatsapp = <R extends RolDeConversacion>(rol: R, id: string) =>
  api.post<Conversacion[R]>(`${una(rol, id)}/whatsapp`);
export const cerrarConversacion = <R extends RolDeConversacion>(rol: R, id: string) =>
  api.post<Conversacion[R]>(`${una(rol, id)}/cerrar`);

// ---- Visitas ----

/** Proponer otra vez reemplaza la anterior. Los horarios van como instantes («2027-01-15T15:00:00.000Z»). */
export const proponerVisita = (id: string, datos: Esquemas['ProponerVisitaDto']) =>
  api.post<ConversacionArrienda>(`${una('arrendador', id)}/visitas`, datos);
/** El horario, tal como llegó. */
export const escogerHorario = (id: string, visitaId: string, horario: string) =>
  api.post<ConversacionBusca>(`${visita('inquilino', id, visitaId)}/escoger`, { horario });
export const ningunoSirve = (id: string, visitaId: string) =>
  api.post<ConversacionBusca>(`${visita('inquilino', id, visitaId)}/ninguno-sirve`);
export const cancelarVisita = <R extends RolDeConversacion>(rol: R, id: string, visitaId: string) =>
  api.post<Conversacion[R]>(`${visita(rol, id, visitaId)}/cancelar`);
export const noVino = (id: string, visitaId: string) =>
  api.post<ConversacionArrienda>(`${visita('arrendador', id, visitaId)}/no-vino`);

// ---- Del anuncio al contrato ----

/** Lo que ya se sabe del contrato para esa persona y lo que falta. No crea nada. */
export const obtenerContratoLleno = (id: string) => api.get<ContratoLleno>(`${una('arrendador', id)}/contrato-lleno`);
export const obtenerContratoPorAceptar = (id: string) =>
  api.get<ContratoPorAceptar>(`${una('inquilino', id)}/contrato`);
/** La cédula no se guarda en el teléfono. `version`: la que se leyó. */
export const aceptarContrato = (id: string, cedula: string, version: number | undefined) =>
  api.post<ContratoPorAceptar>(`${una('inquilino', id)}/aceptar-contrato`, {
    cedula,
    entiendo: true,
    ...(version === undefined ? {} : { documento_version: version }),
  });

// ---- Bloquear ----

export const bloquearDesdeConversacion = (rol: RolDeConversacion, id: string) =>
  api.post<Esquemas['BloqueoDto']>(`${una(rol, id)}/bloqueo`);
export const desbloquearDesdeConversacion = (rol: RolDeConversacion, id: string) =>
  api.delete<Esquemas['BloqueoDto']>(`${una(rol, id)}/bloqueo`);
const bloqueos = (rol: RolDeConversacion) => (rol === 'arrendador' ? '/bloqueos' : '/inquilino/bloqueos');
export const listarBloqueos = (rol: RolDeConversacion) => api.get<Bloqueo[]>(bloqueos(rol));
export const quitarBloqueo = (rol: RolDeConversacion, id: string) =>
  api.delete<Esquemas['BloqueoDto']>(`${bloqueos(rol)}/${encodeURIComponent(id)}`);
