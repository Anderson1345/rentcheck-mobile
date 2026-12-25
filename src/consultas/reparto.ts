import { useQuery } from '@tanstack/react-query';

import { listarMisPartes, listarMisReglas, listarReglas, obtenerReparto } from '../api/reparto';

const FRESCO_MS = 60_000;

export const clavesReparto = {
  reglas: (inmuebleId: string) => ['inmuebles', 'reglas', inmuebleId] as const,
  factura: (facturaId: string) => ['contratos', 'reparto', facturaId] as const,
  misPartes: (contratoId: string, mes: string | null) =>
    ['inquilino', 'contrato', contratoId, 'partes', mes] as const,
  misReglas: (contratoId: string) => ['inquilino', 'contrato', contratoId, 'reglas'] as const,
};

export function useReglas(inmuebleId: string) {
  return useQuery({
    queryKey: clavesReparto.reglas(inmuebleId),
    queryFn: () => listarReglas(inmuebleId),
    staleTime: FRESCO_MS,
    enabled: inmuebleId !== '',
  });
}

/** 404 si esa factura todavía no se ha repartido. */
export function useReparto(facturaId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesReparto.factura(facturaId),
    queryFn: () => obtenerReparto(facturaId),
    staleTime: FRESCO_MS,
    enabled: habilitada && facturaId !== '',
  });
}

export function useMisPartes(contratoId: string, mes: string | null = null, habilitada = true) {
  return useQuery({
    queryKey: clavesReparto.misPartes(contratoId, mes),
    queryFn: () => listarMisPartes(contratoId, mes ?? undefined),
    staleTime: FRESCO_MS,
    enabled: habilitada && contratoId !== '',
  });
}

export function useMisReglas(contratoId: string) {
  return useQuery({
    queryKey: clavesReparto.misReglas(contratoId),
    queryFn: () => listarMisReglas(contratoId),
    staleTime: FRESCO_MS,
    enabled: contratoId !== '',
  });
}
