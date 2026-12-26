import { useQuery } from '@tanstack/react-query';

import { compararEntrega, listarActas, obtenerActa } from '../api/entrega';
import type { RolDePago } from '../api/pagos';
import { clavesContratos } from './contratos';
import { clavesInquilino } from './inquilino';
import { STALE_TIME_INVENTARIO_MS } from './inventario';

/** Cuelgan de la raíz de cada rol: un envío las refresca con todo lo demás. */
const raiz = (rol: RolDePago, contratoId: string) =>
  [
    ...(rol === 'arrendador' ? clavesContratos.todos : clavesInquilino.todos),
    'entrega',
    contratoId,
  ] as const;

/** Las versiones de la entrega y de la devolución. Un servidor viejo no conoce la ruta: sin datos, no se ofrece. */
export function useActas(rol: RolDePago, contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: raiz(rol, contratoId),
    queryFn: () => listarActas(rol, contratoId),
    staleTime: STALE_TIME_INVENTARIO_MS,
    enabled: habilitada,
  });
}

/** Con las URL de sus fotos, que caducan. */
export function useActa(rol: RolDePago, contratoId: string, actaId: string) {
  return useQuery({
    queryKey: [...raiz(rol, contratoId), 'acta', actaId] as const,
    queryFn: () => obtenerActa(rol, contratoId, actaId),
    staleTime: STALE_TIME_INVENTARIO_MS,
  });
}

export function useCompararEntrega(rol: RolDePago, contratoId: string) {
  return useQuery({
    queryKey: [...raiz(rol, contratoId), 'comparar'] as const,
    queryFn: () => compararEntrega(rol, contratoId),
    staleTime: STALE_TIME_INVENTARIO_MS,
  });
}
