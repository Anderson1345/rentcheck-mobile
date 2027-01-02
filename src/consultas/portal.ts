// Lo público del portal (la lista, las zonas, un anuncio, su historia y comparar) y las búsquedas guardadas. Las direcciones de las fotos vencen en 1 hora: viven
// solo en esta memoria y, si una no abre, se vuelve a pedir.
import { type InfiniteData, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { ErrorApi } from '../api/cliente';
import {
  type AnuncioPublico,
  buscarAnuncios,
  compararAnuncios,
  type Filtros,
  listarBusquedas,
  obtenerAnuncio,
  obtenerHistoriaDelLugar,
  obtenerZonas,
  type OrdenBusqueda,
  type PaginaDeAnuncios,
} from '../api/portal';
import { useSesion } from '../sesion/SesionProvider';
import { clavesPortal } from './clavesPortal';

const ENTRE_RENOVACIONES_MS = 60_000;

/** Varias fotos vencen a la vez y cada una avisa: se pide una sola vez, y no otra enseguida si siguen sin abrir. */
export function useRenovar(pedir: () => unknown): () => void {
  const ultima = useRef(0);
  const actual = useRef(pedir);
  useEffect(() => {
    actual.current = pedir;
  });
  return useCallback(() => {
    if (Date.now() - ultima.current < ENTRE_RENOVACIONES_MS) return;
    ultima.current = Date.now();
    actual.current();
  }, []);
}

/** Uno al que le cambian el precio mientras se pasa de página puede venir dos veces: queda donde salió primero. */
export function sinRepetidos(datos: InfiniteData<PaginaDeAnuncios> | undefined): AnuncioPublico[] {
  const vistos = new Set<string>();
  return (datos?.pages ?? []).flatMap((p) => p.items).filter((a) => !vistos.has(a.codigo) && Boolean(vistos.add(a.codigo)));
}

const esCodigo = (error: unknown, codigo: string) => error instanceof ErrorApi && error.codigo === codigo;

export function useLugares(filtros: Filtros, orden: OrdenBusqueda, habilitada: boolean) {
  const cliente = useQueryClient();
  const consulta = useInfiniteQuery({
    queryKey: clavesPortal.lista(filtros, orden),
    queryFn: ({ pageParam }) => buscarAnuncios(filtros, orden, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (ultima: PaginaDeAnuncios) => ultima.siguiente_cursor,
    enabled: habilitada,
  });
  // El cursor ya no sirve: desde el principio.
  const danado = esCodigo(consulta.error, 'CURSOR_INVALIDO');
  useEffect(() => {
    if (danado) void cliente.resetQueries({ queryKey: clavesPortal.lista(filtros, orden), exact: true });
  }, [danado, cliente, filtros, orden]);
  const renovar = useRenovar(() => consulta.refetch({ cancelRefetch: false }));
  return { consulta, lugares: sinRepetidos(consulta.data), primera: consulta.data?.pages[0], renovar };
}

export const useZonas = () =>
  useQuery({ queryKey: clavesPortal.zonas(null), queryFn: () => obtenerZonas(), staleTime: 5 * 60_000 });

/** Con la sesión de quien busca trae `contigo`: al entrar se pide otra vez, con lo de antes a la vista. */
export function useAnuncio(codigo: string | null) {
  const quien = useSesion().usuario?.id ?? null;
  const consulta = useQuery({
    queryKey: clavesPortal.anuncio(codigo ?? '', quien),
    queryFn: () => obtenerAnuncio(codigo ?? ''),
    enabled: codigo !== null,
    placeholderData: (antes) => (antes?.codigo === codigo ? antes : undefined),
  });
  const renovar = useRenovar(() => consulta.refetch({ cancelRefetch: false }));
  return { consulta, renovar };
}

export const useHistoriaDelLugar = (codigo: string | null, habilitada = true) =>
  useQuery({
    queryKey: clavesPortal.historia(codigo ?? ''),
    queryFn: () => obtenerHistoriaDelLugar(codigo ?? ''),
    enabled: codigo !== null && habilitada,
    staleTime: 5 * 60_000,
  });

export const useComparacion = (a: string, b: string, habilitada: boolean) => {
  const consulta = useQuery({
    queryKey: clavesPortal.comparar(a, b),
    queryFn: () => compararAnuncios(a, b),
    enabled: habilitada,
  });
  const renovar = useRenovar(() => consulta.refetch({ cancelRefetch: false }));
  return { consulta, renovar };
};

/** `alDia`: se llega por un aviso de algo que acaba de salir, y lo guardado en memoria no lo trae. */
export const useBusquedas = ({ habilitada = true, alDia = false } = {}) =>
  useQuery({
    queryKey: clavesPortal.busquedas,
    queryFn: listarBusquedas,
    enabled: habilitada,
    refetchOnMount: alDia ? 'always' : true,
  });
