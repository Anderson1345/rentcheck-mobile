import { useQuery } from '@tanstack/react-query';

import { obtenerVersionPolitica } from '../api/cuenta';

export const clavePolitica = ['politica'] as const;

export function usePoliticaVigente() {
  return useQuery({
    queryKey: clavePolitica,
    queryFn: obtenerVersionPolitica,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
