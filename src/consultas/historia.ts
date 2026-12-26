import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { type GrupoHistoria, obtenerCierre, obtenerHistoria } from '../api/historia';
import type { Rol } from '../api/servicios';

const FRESCO_MS = 60_000;

export const clavesHistoria = {
  historia: (rol: Rol, contratoId: string, grupo: GrupoHistoria | null) =>
    rol === 'arrendador'
      ? (['contratos', 'historia', contratoId, grupo] as const)
      : (['inquilino', 'contrato', contratoId, 'historia', grupo] as const),
  cierre: (rol: Rol, contratoId: string, mes: string) =>
    rol === 'arrendador'
      ? (['contratos', 'cierre', contratoId, mes] as const)
      : (['inquilino', 'contrato', contratoId, 'cierre', mes] as const),
};

/** De a páginas, de lo más nuevo a lo más viejo. */
export function useHistoria(rol: Rol, contratoId: string, grupo: GrupoHistoria | null) {
  return useInfiniteQuery({
    queryKey: clavesHistoria.historia(rol, contratoId, grupo),
    queryFn: ({ pageParam }) => obtenerHistoria(rol, contratoId, grupo, pageParam ?? undefined),
    initialPageParam: null as string | null,
    getNextPageParam: (pagina) => pagina.siguiente_cursor,
    staleTime: FRESCO_MS,
    enabled: contratoId !== '',
  });
}

export function useCierre(rol: Rol, contratoId: string, mes: string, habilitada = true) {
  return useQuery({
    queryKey: clavesHistoria.cierre(rol, contratoId, mes),
    queryFn: () => obtenerCierre(rol, contratoId, mes),
    staleTime: FRESCO_MS,
    enabled: habilitada && contratoId !== '' && mes !== '',
  });
}
