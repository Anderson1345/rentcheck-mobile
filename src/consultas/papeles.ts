import { keepPreviousData, useQuery } from '@tanstack/react-query';

import {
  type FiltroExpediente,
  listarSoportes,
  obtenerAvisosCobro,
  previaDeExpediente,
} from '../api/papeles';
import type { RolDePago } from '../api/pagos';
import { clavesContratos, STALE_TIME_DOCUMENTOS_MS } from './contratos';
import { clavesInquilino } from './inquilino';

const raiz = (rol: RolDePago) =>
  rol === 'arrendador' ? clavesContratos.todos : clavesInquilino.todos;

export function usePreviaDeExpediente(
  rol: RolDePago,
  contratoId: string,
  filtro: FiltroExpediente | null,
) {
  return useQuery({
    queryKey: [...raiz(rol), 'expediente', contratoId, filtro] as const,
    queryFn: () => previaDeExpediente(rol, contratoId, filtro as FiltroExpediente),
    enabled: filtro !== null,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** Con las URL de sus archivos, que caducan. */
export function useSoportes(rol: RolDePago, contratoId: string) {
  return useQuery({
    queryKey: [...raiz(rol), 'soportes', contratoId] as const,
    queryFn: () => listarSoportes(rol, contratoId),
    staleTime: STALE_TIME_DOCUMENTOS_MS,
  });
}

export const claveAvisosCobro = (contratoId: string) =>
  [...clavesContratos.todos, 'avisos-cobro', contratoId] as const;

/** Si hoy ya se abrió el mensaje o la llamada, también desde otro teléfono. */
export function useAvisosCobro(contratoId: string) {
  return useQuery({
    queryKey: claveAvisosCobro(contratoId),
    queryFn: () => obtenerAvisosCobro(contratoId),
    staleTime: 30_000,
    retry: false,
  });
}
