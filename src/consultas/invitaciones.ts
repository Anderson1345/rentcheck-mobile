import { useQuery } from '@tanstack/react-query';

import { listarInvitacionesTomadas } from '../api/invitaciones';
import { clavesContratos } from './contratos';

/** Cuelga de los contratos: cuando aceptan una, aparece el contrato. */
export function useInvitacionesTomadas() {
  return useQuery({
    queryKey: [...clavesContratos.todos, 'invitaciones'] as const,
    queryFn: listarInvitacionesTomadas,
    staleTime: 30_000,
  });
}
