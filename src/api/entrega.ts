// Actas de entrega y de devolución: quien arrienda las arma y las envía; quien vive ahí las mira foto por foto y las
// acepta, con notas o sin ellas. Una enviada no cambia: si hay algo por corregir, se envía otra versión.
import { api, type ArchivoSubida } from './cliente';
import type { Momento } from './inventario';
import type { RolDePago } from './pagos';
import type { components } from './tipos.gen';

export type ResumenActa = components['schemas']['ResumenActaDto'];
export type ActaEntrega = components['schemas']['ActaEntregaDto'];
export type FotoDeActa = components['schemas']['FotoDeActaDto'];
export type NotaDeEntrega = components['schemas']['NotaEntregaDto'];
export type CompararEntrega = components['schemas']['CompararEntregaDto'];
export type DatosDeActa = components['schemas']['GuardarActaDto'];
export type NotaNueva = components['schemas']['NotaNuevaDto'];

const base = (rol: RolDePago, contratoId: string) =>
  `${rol === 'arrendador' ? '' : '/inquilino'}/contratos/${encodeURIComponent(contratoId)}/entrega`;
const acta = (rol: RolDePago, contratoId: string, actaId: string) =>
  `${base(rol, contratoId)}/actas/${encodeURIComponent(actaId)}`;

export const listarActas = async (rol: RolDePago, contratoId: string) =>
  (await api.get<components['schemas']['ActasEntregaDto']>(base(rol, contratoId))).actas;

export const obtenerActa = (rol: RolDePago, contratoId: string, actaId: string) =>
  api.get<ActaEntrega>(acta(rol, contratoId, actaId));

export const rutaActaPdf = (rol: RolDePago, contratoId: string, actaId: string) =>
  `${acta(rol, contratoId, actaId)}/pdf`;

export const compararEntrega = (rol: RolDePago, contratoId: string) =>
  api.get<CompararEntrega>(`${base(rol, contratoId)}/comparar`);

/** Si la última ya se envió, empieza una versión nueva. */
export const guardarActa = (contratoId: string, momento: Momento, datos: DatosDeActa) =>
  api.patch<ActaEntrega>(`${base('arrendador', contratoId)}/${momento}`, datos);

/** Con las fotos que haya. Desde ahí esa versión no cambia. */
export const enviarActa = (contratoId: string, momento: Momento) =>
  api.post<ActaEntrega>(`${base('arrendador', contratoId)}/${momento}/enviar`);

export const agregarFotoPropia = (
  contratoId: string,
  actaId: string,
  zona: string,
  foto: ArchivoSubida,
  clave: string,
) =>
  api.subirArchivo<ActaEntrega>(
    `${acta('inquilino', contratoId, actaId)}/fotos`,
    'foto',
    foto,
    { zona },
    { encabezados: { 'Idempotency-Key': clave } },
  );

export const aceptarActa = (contratoId: string, actaId: string, notas: NotaNueva[]) =>
  api.post<ActaEntrega>(`${acta('inquilino', contratoId, actaId)}/aceptar`, { notas });
