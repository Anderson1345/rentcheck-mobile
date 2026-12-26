// Panel del arrendador (B0.6-A2, B-58). Tipos GENERADOS desde el OpenAPI (PanelArrendadorDto y sus
// esquemas); aquí solo se les da un nombre corto. El servidor calcula todo (mes actual de Bogotá, recaudo,
// mora, tendencia, pendientes) y la app lo muestra: no recalcula nada. 401 con otro rol o sin sesión.

import { api } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { components } from './tipos.gen';

export type PanelArrendador = Omit<
  ConServidorViejo<
    components['schemas']['PanelArrendadorDto'],
    'ultimos_12_meses' | 'comparacion_12_meses'
  >,
  'pendientes'
> & { pendientes: PendientesPanel };
export type RecaudoPanel = components['schemas']['RecaudoPanelDto'];
export type OcupacionPanel = components['schemas']['OcupacionPanelDto'];
export type MoraPanel = components['schemas']['MoraPanelDto'];
export type TendenciaMes = components['schemas']['TendenciaMesDto'];
export type PendientesPanel = ConServidorViejo<
  components['schemas']['PendientesPanelDto'],
  | 'contratos_por_decidir'
  | 'desacuerdos_abiertos'
  | 'partes_por_confirmar'
  | 'reclamos_de_partes'
  | 'servicios_por_confirmar'
  | 'cobros_por_responder'
  | 'acuerdos_por_responder'
  | 'cuotas_vencidas'
>;
export type ContratoPendiente = components['schemas']['ContratoPendienteDto'];
export type IncrementoDisponible = components['schemas']['IncrementoDisponibleDto'];
// B0.7-B: ocupación por unidad e ingresos por inmueble (los usa la pestaña Inmuebles, R2-A).
export type UnidadOcupacionPanel = components['schemas']['UnidadOcupacionPanelDto'];
export type EstadoOcupacionUnidad = components['schemas']['EstadoOcupacionUnidad'];
export type InmueblePanel = components['schemas']['InmueblePanelDto'];

/** Todo el Panel en una sola respuesta de solo lectura, sin parámetros. */
export const obtenerPanelArrendador = () => api.get<PanelArrendador>('/arrendadores/panel');
