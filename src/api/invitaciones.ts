// Quien arrienda y la invitación que le mandó quien vive ahí. El código abre lo compartido: vive solo en memoria y va
// en el cuerpo de la petición, nunca en una ruta.
import { api } from './cliente';
import type { components } from './tipos.gen';

export type InvitacionAbierta = components['schemas']['InvitacionAbiertaDto'];
export type InvitacionTomada = components['schemas']['InvitacionTomadaDto'];
export type CuerpoTomar = components['schemas']['TomarInvitacionDto'];

export const listarInvitacionesTomadas = () =>
  api.get<InvitacionTomada[]>('/invitaciones-arriendo');

/** No la toma ni deja nada escrito. */
export const abrirInvitacion = (codigo: string) =>
  api.post<InvitacionAbierta>('/invitaciones-arriendo/abrir', { codigo });

/** No crea nada: espera a que quien vive ahí responda. Tomarla otra vez la corrige. */
export const tomarInvitacion = (id: string, cuerpo: CuerpoTomar) =>
  api.post<InvitacionTomada>(`/invitaciones-arriendo/${encodeURIComponent(id)}/tomar`, cuerpo);
