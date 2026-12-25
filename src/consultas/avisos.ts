import { useQuery } from '@tanstack/react-query';

import { obtenerPreferencias } from '../api/avisos';

export const claveAvisos = ['preferencias-avisos'] as const;

export function usePreferenciasAvisos() {
  return useQuery({ queryKey: claveAvisos, queryFn: obtenerPreferencias, staleTime: 60_000 });
}
