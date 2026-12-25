import { useQuery } from '@tanstack/react-query';

import { listarEnlaces } from '../api/enlaces';

/** Cuelga de "contratos": un pago que cambia puede dejar un enlace sin efecto. Nunca guarda direcciones. */
export const claveEnlaces = ['contratos', 'enlaces'] as const;

export function useEnlaces() {
  return useQuery({ queryKey: claveEnlaces, queryFn: listarEnlaces, staleTime: 30_000 });
}
