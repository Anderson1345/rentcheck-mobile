// El recibo que se reparte entre varios (BK1-C). El servidor hace la cuenta y la vista previa; quien vive
// ahí nunca recibe nombres ni unidades de los demás.

import { api, type ArchivoSubida } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { FacturaServicio } from './servicios';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type MetodoReparto = Esquemas['MetodoReparto'];
export type ReglaReparto = Esquemas['ReglaRepartoDto'];
export type CrearRegla = Esquemas['CrearReglaDto'];
export type AjusteReparto = Esquemas['AjusteRepartoDto'];
export type VistaPreviaReparto = Esquemas['VistaPreviaRepartoDto'];
export type Reparto = Omit<
  ConServidorViejo<
    Esquemas['RepartoDto'],
    'total_recibido_centavos' | 'total_por_recibir_centavos'
  >,
  'factura'
> & { factura: FacturaServicio };
export type Parte = Esquemas['ParteDto'];
export type EstadoParte = Esquemas['EstadoParte'];
export type MiParte = Omit<Esquemas['MiParteDto'], 'factura'> & { factura: FacturaServicio };
export type Reclamo = Esquemas['ReclamoDto'];
export type MotivoReclamo = Esquemas['MotivoReclamoParte'];
export type ReglaDelInquilino = Esquemas['ReglaDelInquilinoDto'];
type MedioPago = Esquemas['MedioPago'];

const id = encodeURIComponent;

export const listarReglas = (inmuebleId: string) =>
  api.get<ReglaReparto[]>(`/inmuebles/${id(inmuebleId)}/reglas-reparto`);

export const crearRegla = (inmuebleId: string, cuerpo: CrearRegla) =>
  api.post<ReglaReparto[]>(`/inmuebles/${id(inmuebleId)}/reglas-reparto`, cuerpo);

export const vistaPreviaReparto = (facturaId: string, ajuste: AjusteReparto = {}) =>
  api.post<VistaPreviaReparto>(
    `/facturas-servicio/${id(facturaId)}/reparto/vista-previa`,
    ajuste,
  );

/** La huella es la de la vista previa que se vio: 409 REPARTO_CAMBIO si ya no es esa. */
export const confirmarReparto = (facturaId: string, huella: string, ajuste: AjusteReparto = {}) =>
  api.post<Reparto>(`/facturas-servicio/${id(facturaId)}/reparto`, { ...ajuste, huella });

export const obtenerReparto = (facturaId: string) =>
  api.get<Reparto>(`/facturas-servicio/${id(facturaId)}/reparto`);

export const marcarParteRecibida = (parteId: string, medio?: MedioPago) =>
  api.post<Reparto>(`/partes-factura/${id(parteId)}/recibida`, medio ? { medio } : {});

export const marcarParteNoRecibida = (parteId: string) =>
  api.post<Reparto>(`/partes-factura/${id(parteId)}/no-recibida`);

/** El reclamo tenía razón de ser: se manda el reparto corregido con la huella de su vista previa. */
export const aceptarReclamo = (reclamoId: string, huella: string, ajuste: AjusteReparto) =>
  api.post<Reparto>(`/reclamos-parte/${id(reclamoId)}/aceptar`, { ...ajuste, huella });

export const rechazarReclamo = (reclamoId: string, explicacion: string) =>
  api.post<Reparto>(`/reclamos-parte/${id(reclamoId)}/rechazar`, {
    explicacion: explicacion.trim(),
  });

// ---- Quien vive ahí ----

const mio = (contratoId: string) => `/inquilino/contratos/${id(contratoId)}`;

export const listarMisReglas = (contratoId: string) =>
  api.get<ReglaDelInquilino[]>(`${mio(contratoId)}/reglas-reparto`);

export const listarMisPartes = (contratoId: string, mes?: string) =>
  api.get<MiParte[]>(`${mio(contratoId)}/partes${mes ? `?mes=${mes}` : ''}`);

export const marcarParteDada = (contratoId: string, parteId: string, medio?: MedioPago) =>
  api.post<MiParte>(`${mio(contratoId)}/partes/${id(parteId)}/dada`, medio ? { medio } : {});

export const reclamarParte = (
  contratoId: string,
  parteId: string,
  motivo: MotivoReclamo,
  texto: string,
  foto: ArchivoSubida | null,
) =>
  api.subirArchivo<MiParte>(`${mio(contratoId)}/partes/${id(parteId)}/reclamo`, 'foto', foto, {
    motivo,
    ...(texto.trim() ? { texto: texto.trim() } : {}),
  });
