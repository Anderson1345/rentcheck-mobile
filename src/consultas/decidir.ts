import { useQuery } from '@tanstack/react-query';

import { listarPorDecidir } from '../api/decidir';

/** Cuelga de "contratos": un pago, un aviso o un aumento la vuelve a pedir. */
export function usePorDecidir(habilitada = true) {
  return useQuery({
    queryKey: ['contratos', 'por-decidir'],
    queryFn: listarPorDecidir,
    enabled: habilitada,
  });
}
