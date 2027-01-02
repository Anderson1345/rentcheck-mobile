import { useQuery } from '@tanstack/react-query';

import { obtenerFicha } from '../api/ficha';

export const claveFicha = (unidadId: string) => ['inmuebles', 'ficha', unidadId] as const;

export function useFicha(inmuebleId: string, unidadId: string, habilitada = true) {
  return useQuery({
    queryKey: claveFicha(unidadId),
    queryFn: () => obtenerFicha(inmuebleId, unidadId),
    // Trae las URLs firmadas de las fotos.
    staleTime: 60_000,
    enabled: habilitada && inmuebleId !== '' && unidadId !== '',
  });
}
