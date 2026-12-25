import type { Href } from 'expo-router';

import type { TipoServicio } from '../../../api/servicios';

type PantallaRecibo = 'repartir' | 'parte' | 'reclamo' | 'pago' | 'anular';

/** El recibo se busca por su id: el de cada parte cambia cada vez que se reparte. */
export const rutaCompartido = (
  facturaId: string,
  pantalla: PantallaRecibo | null = null,
  params: Record<string, string> = {},
): Href =>
  ({
    pathname: `/recibo-compartido/[id]${pantalla ? `/${pantalla}` : ''}`,
    params: { id: facturaId, ...params },
  }) as unknown as Href;

export const rutaServicioCompartido = (inmuebleId: string, servicio: TipoServicio, mes?: string): Href =>
  ({
    pathname: '/inmueble/[id]/compartido',
    params: { id: inmuebleId, servicio, ...(mes ? { mes } : {}) },
  }) as unknown as Href;

export const rutaRegla = (inmuebleId: string, servicio: TipoServicio): Href =>
  ({ pathname: '/inmueble/[id]/regla', params: { id: inmuebleId, servicio } }) as unknown as Href;

export const rutaMisPartes = (contratoId: string): Href =>
  ({ pathname: '/mi-contrato/[id]/partes', params: { id: contratoId } }) as unknown as Href;

export const rutaMiParte = (contratoId: string, facturaId: string): Href =>
  ({ pathname: '/mi-contrato/[id]/parte', params: { id: contratoId, facturaId } }) as unknown as Href;
