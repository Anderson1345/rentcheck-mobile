import { useQuery } from '@tanstack/react-query';

import {
  listarDanos,
  listarFotosPropias,
  listarMisArriendos,
  obtenerInvitacion,
  obtenerMiArriendo,
} from '../api/miArriendo';
import { clavesInquilino } from './inquilino';
import { STALE_TIME_INVENTARIO_MS } from './inventario';

/** Cuelgan de la raíz de quien vive ahí: un envío las refresca y cerrar la sesión las borra. */
const RAIZ = [...clavesInquilino.todos, 'mi-arriendo'] as const;

/** Un servidor viejo no conoce la ruta: sin datos, no se ofrece. */
export function useMisArriendos(habilitada = true) {
  return useQuery({
    queryKey: RAIZ,
    queryFn: listarMisArriendos,
    staleTime: 30_000,
    enabled: habilitada,
  });
}

export function useMiArriendo(id: string) {
  return useQuery({
    queryKey: [...RAIZ, id] as const,
    queryFn: () => obtenerMiArriendo(id),
    staleTime: 30_000,
  });
}

export function useDanosPropios(id: string) {
  return useQuery({
    queryKey: [...RAIZ, id, 'danos'] as const,
    queryFn: () => listarDanos(id),
    staleTime: STALE_TIME_INVENTARIO_MS,
  });
}

export function useFotosPropias(id: string) {
  return useQuery({
    queryKey: [...RAIZ, id, 'fotos'] as const,
    queryFn: () => listarFotosPropias(id),
    staleTime: STALE_TIME_INVENTARIO_MS,
  });
}

export function useInvitacion(id: string, invitacionId: string | null) {
  return useQuery({
    queryKey: [...RAIZ, id, 'invitacion', invitacionId] as const,
    queryFn: () => obtenerInvitacion(id, invitacionId ?? ''),
    enabled: invitacionId !== null,
    staleTime: 0,
  });
}
