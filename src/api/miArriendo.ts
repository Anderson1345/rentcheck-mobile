// «Mi arriendo»: lo que anota quien vive ahí cuando quien le arrienda no usa RentCheck. Son sus anotaciones: no crean un
// contrato, no avisan a nadie y un mes sin anotar no dice que se deba.
import { api, type ArchivoSubida } from './cliente';
import type { components } from './tipos.gen';

export type MiArriendoResumen = components['schemas']['MiArriendoResumenDto'];
export type MiArriendo = components['schemas']['MiArriendoDto'];
export type MesPropio = components['schemas']['MesPropioDto'];
export type PagoPropio = components['schemas']['PagoPropioDto'];
export type DanoPropio = components['schemas']['DanoPropioDto'];
export type FotoPropia = components['schemas']['FotoPropiaDto'];
export type InvitacionArriendo = components['schemas']['InvitacionArriendoDto'];
export type InvitacionCreada = components['schemas']['InvitacionCreadaDto'];
export type InvitacionDetalle = components['schemas']['InvitacionDetalleDto'];
export type CuerpoMiArriendo = components['schemas']['CrearMiArriendoDto'];
export type CuerpoPagoPropio = components['schemas']['AnotarPagoPropioDto'];
export type CuerpoDanoPropio = components['schemas']['AnotarDanoPropioDto'];
export type RespuestaInvitacion = components['schemas']['ResponderInvitacionDto'];

const RAIZ = '/inquilino/mi-arriendo';
const uno = (id: string) => `${RAIZ}/${encodeURIComponent(id)}`;
const conClave = (clave: string) => ({ encabezados: { 'Idempotency-Key': clave } });

export const listarMisArriendos = () => api.get<MiArriendoResumen[]>(RAIZ);
export const obtenerMiArriendo = (id: string) => api.get<MiArriendo>(uno(id));

export const crearMiArriendo = (cuerpo: CuerpoMiArriendo, clave: string) =>
  api.post<MiArriendo>(RAIZ, cuerpo, conClave(clave));

/** Lo que no llega queda como estaba. */
export const corregirMiArriendo = (id: string, cuerpo: Partial<CuerpoMiArriendo>) =>
  api.patch<MiArriendo>(uno(id), cuerpo);

/** Queda de solo lectura. No se deshace. */
export const terminarMiArriendo = (id: string) => api.post<MiArriendo>(`${uno(id)}/terminar`);

export const rutaMiArriendoPdf = (id: string) => `${uno(id)}/pdf`;

// ---- Pagos ----

/** No se corrige: se anula y se anota otro. */
export const anotarPagoPropio = (
  id: string,
  { valor_centavos, ...resto }: CuerpoPagoPropio,
  foto: ArchivoSubida | null,
  clave: string,
) =>
  api.subirArchivo<PagoPropio>(
    `${uno(id)}/pagos`,
    'foto',
    foto,
    { ...resto, valor_centavos: String(valor_centavos) },
    conClave(clave),
  );

export const anularPagoPropio = (id: string, pagoId: string) =>
  api.post<PagoPropio>(`${uno(id)}/pagos/${encodeURIComponent(pagoId)}/anular`);

export const obtenerFotoDePago = (id: string, pagoId: string) =>
  api.get<components['schemas']['FotoDePagoPropioDto']>(
    `${uno(id)}/pagos/${encodeURIComponent(pagoId)}/foto`,
  );

// ---- Daños ----

export const listarDanos = (id: string) => api.get<DanoPropio[]>(`${uno(id)}/danos`);

export const anotarDano = (id: string, cuerpo: CuerpoDanoPropio, clave: string) =>
  api.post<DanoPropio>(`${uno(id)}/danos`, cuerpo, conClave(clave));

export const corregirDano = (id: string, danoId: string, cuerpo: Partial<CuerpoDanoPropio>) =>
  api.patch<DanoPropio>(`${uno(id)}/danos/${encodeURIComponent(danoId)}`, cuerpo);

export const agregarFotoDeDano = (id: string, danoId: string, foto: ArchivoSubida, clave: string) =>
  api.subirArchivo<FotoPropia>(
    `${uno(id)}/danos/${encodeURIComponent(danoId)}/fotos`,
    'foto',
    foto,
    {},
    conClave(clave),
  );

// ---- Fotos del lugar ----

export const listarFotosPropias = (id: string) => api.get<FotoPropia[]>(`${uno(id)}/fotos`);

export const guardarFotoPropia = (
  id: string,
  espacio: string,
  foto: ArchivoSubida,
  clave: string,
) => api.subirArchivo<FotoPropia>(`${uno(id)}/fotos`, 'foto', foto, { espacio }, conClave(clave));

/** Del lugar o de un daño. Es solo suya: se borra de verdad. */
export const borrarFotoPropia = (id: string, fotoId: string) =>
  api.delete(`${uno(id)}/fotos/${encodeURIComponent(fotoId)}`);

// ---- Invitar a quien arrienda ----

const invitacion = (id: string, invitacionId: string) =>
  `${uno(id)}/invitaciones/${encodeURIComponent(invitacionId)}`;

/** Trae la dirección, que no se vuelve a dar: vive solo en memoria. */
export const invitar = (id: string, con: { con_fotos: boolean; con_danos: boolean }) =>
  api.post<InvitacionCreada>(`${uno(id)}/invitaciones`, con);

export const obtenerInvitacion = (id: string, invitacionId: string) =>
  api.get<InvitacionDetalle>(invitacion(id, invitacionId));

export const anularInvitacion = (id: string, invitacionId: string) =>
  api.post<InvitacionArriendo>(`${invitacion(id, invitacionId)}/anular`);

export const responderInvitacion = (
  id: string,
  invitacionId: string,
  cuerpo: RespuestaInvitacion,
) => api.post<InvitacionDetalle>(`${invitacion(id, invitacionId)}/respuesta`, cuerpo);
