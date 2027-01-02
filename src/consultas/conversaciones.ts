// Las conversaciones de cada rol. La lista va por páginas y es una sola: la pantalla y la insignia de la pestaña la comparten.
import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { esFallaDeConexion } from '../api/cliente';
import { type Conversacion, listarConversaciones, type PaginaDeConversaciones, type RolDeConversacion } from '../api/conversaciones';
import { esCodigo } from '../api/errores';
import { clavesConversaciones } from './clavesPortal';
import { useRefrescarAlEnfocar } from './enfoque';
import { useRefrescarAlVolverAPrimerPlano } from './primerPlano';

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

/** Una que recibe un mensaje mientras se pasa de página puede venir dos veces: queda donde salió primero. */
export function sinRepetidas<R extends RolDeConversacion>(datos: InfiniteData<PaginaDeConversaciones[R]> | undefined): Conversacion[R][] | undefined {
  if (!datos) return undefined;
  const vistas = new Set<string>();
  return datos.pages
    .flatMap((p) => p.items as Conversacion[R][])
    .filter((c) => !vistas.has(c.id) && Boolean(vistas.add(c.id)));
}

/** Lo que hacen igual las dos listas: ponerse al día al volver, arrastrar y empezar de nuevo si el cursor ya no sirve. */
export function useListaDeConversaciones<R extends RolDeConversacion>(consulta: ReturnType<typeof useConversaciones<R>>) {
  const cliente = useQueryClient();
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);
  useRefrescarAlVolverAPrimerPlano(consulta);
  const danado = esCodigo(consulta.error, 'CURSOR_INVALIDO');
  useEffect(() => {
    if (danado) void cliente.resetQueries({ queryKey: clavesConversaciones.todos, predicate: (q) => esCodigo(q.state.error, 'CURSOR_INVALIDO') });
  }, [danado, cliente]);
  const arrastrar = async () => {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  };
  return {
    lista: sinRepetidas<R>(consulta.data),
    refrescando,
    arrastrar: () => void arrastrar(),
    /** Por qué no llegaron más. La conexión la cuenta la pantalla. */
    errorDeMas: consulta.isFetchNextPageError && !danado && !esFallaDeConexion(consulta.error) ? consulta.error : null,
  };
}
