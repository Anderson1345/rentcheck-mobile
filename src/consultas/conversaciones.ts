// Las conversaciones de cada rol. La lista va por páginas y es una sola: la pantalla y la insignia de la pestaña la comparten.
import { type InfiniteData, useInfiniteQuery } from '@tanstack/react-query';

import { listarConversaciones, type PaginaDeConversaciones, type RolDeConversacion } from '../api/conversaciones';
import { clavesConversaciones } from './clavesPortal';

export function useConversaciones<R extends RolDeConversacion>(
  rol: R,
  { anuncioId = null, habilitada = true }: { anuncioId?: string | null; habilitada?: boolean } = {},
) {
  return useInfiniteQuery({
    queryKey: clavesConversaciones.lista(rol, anuncioId),
    queryFn: ({ pageParam }) =>
      listarConversaciones(rol, { cursor: pageParam, anuncioId: anuncioId ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima: PaginaDeConversaciones[R]) => ultima.siguiente_cursor,
    staleTime: 15_000,
    enabled: habilitada,
  });
}

/** En cuántas conversaciones hay algo sin leer. */
export const mensajesSinLeer = (datos: InfiniteData<PaginaDeConversaciones[RolDeConversacion]> | undefined): number =>
  (datos?.pages ?? []).reduce((suma, p) => suma + p.items.filter((c) => c.sin_leer > 0).length, 0);
