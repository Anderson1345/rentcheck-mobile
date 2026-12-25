import type { Href } from 'expo-router';

export const RUTA_POR_DECIDIR = '/por-decidir' as unknown as Href;
export const rutaDecidir = (contratoId: string): Href =>
  ({ pathname: '/contrato/[id]/decidir', params: { id: contratoId } }) as unknown as Href;
