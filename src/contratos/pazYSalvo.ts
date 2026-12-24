import type { EstadoContratoApi } from '../api/contratos';

const ESTADOS: readonly EstadoContratoApi[] = ['ACTIVO', 'VENCIDO', 'TERMINADO_ANTICIPADAMENTE'];

/** Estados con los que se ofrece el paz y salvo (el servidor decide igual al crearlo). */
export const admitePazYSalvo = (estado: EstadoContratoApi) => ESTADOS.includes(estado);
