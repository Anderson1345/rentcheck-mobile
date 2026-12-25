import { useQuery } from '@tanstack/react-query';

import { obtenerMiSaldoAnterior, obtenerSaldoAnterior } from '../api/existente';
import type { Rol } from '../api/servicios';

export const claveSaldo = (rol: Rol, contratoId: string) =>
  rol === 'arrendador'
    ? (['contratos', 'saldo-anterior', contratoId] as const)
    : (['inquilino', 'contrato', contratoId, 'saldo-anterior'] as const);

/** Trae fotos con URL firmada en las versiones: se considera viejo en un minuto. */
export function useSaldoAnterior(rol: Rol, contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: claveSaldo(rol, contratoId),
    queryFn: () =>
      rol === 'arrendador' ? obtenerSaldoAnterior(contratoId) : obtenerMiSaldoAnterior(contratoId),
    staleTime: 60_000,
    enabled: habilitada && contratoId !== '',
  });
}
