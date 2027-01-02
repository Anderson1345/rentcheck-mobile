// Los anuncios de quien arrienda. Las fotos traen direcciones que vencen: viven solo en la memoria de las consultas.
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  type AnuncioDeUnidad,
  type AnuncioPropio,
  listarAnuncios,
  obtenerAnuncioDeUnidad,
  obtenerDemanda,
  obtenerVistaPrevia,
} from '../api/anuncios';
import { usePortalActivo } from './capacidades';
import { clavesAnuncios } from './clavesPortal';

const RECIEN_MS = 15_000;

/** Solo se pide con el portal activo (R32). */
export function useAnuncioDeUnidad(inmuebleId: string, unidadId: string, habilitada = true) {
  const activo = usePortalActivo();
  return useQuery({
    queryKey: clavesAnuncios.deUnidad(unidadId),
    queryFn: () => obtenerAnuncioDeUnidad(inmuebleId, unidadId),
    staleTime: RECIEN_MS,
    enabled: activo && habilitada && inmuebleId !== '' && unidadId !== '',
  });
}

export function useVistaPrevia(inmuebleId: string, unidadId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesAnuncios.vistaPrevia(unidadId),
    queryFn: () => obtenerVistaPrevia(inmuebleId, unidadId),
    staleTime: RECIEN_MS,
    enabled: habilitada && inmuebleId !== '' && unidadId !== '',
  });
}

export function useMisAnuncios(habilitada = true) {
  return useQuery({
    queryKey: clavesAnuncios.lista,
    queryFn: listarAnuncios,
    staleTime: RECIEN_MS,
    enabled: habilitada,
  });
}

export function useDemanda(id: string, habilitada: boolean) {
  return useQuery({
    queryKey: clavesAnuncios.demanda(id),
    queryFn: () => obtenerDemanda(id),
    staleTime: 5 * 60_000,
    enabled: habilitada,
  });
}

/** Cada cambio responde cómo quedó el anuncio: se ve de una vez, sin esperar a que todo se vuelva a pedir. */
export function useAnotarAnuncio() {
  const cliente = useQueryClient();
  return (nuevo: AnuncioPropio) => {
    cliente.setQueryData<AnuncioPropio[]>(clavesAnuncios.lista, (lista) =>
      !lista
        ? lista
        : lista.some((a) => a.id === nuevo.id)
          ? lista.map((a) => (a.id === nuevo.id ? nuevo : a))
          : [nuevo, ...lista],
    );
    cliente.setQueryData<AnuncioDeUnidad>(clavesAnuncios.deUnidad(nuevo.unidad_id), (hay) =>
      hay && { ...hay, anuncio: nuevo.situacion === 'CERRADO' ? null : nuevo },
    );
  };
}

export interface TextosEscritos {
  titulo: string;
  descripcion: string;
}
const SIN_ESCRIBIR: TextosEscritos = { titulo: '', descripcion: '' };
const claveEscrito = (unidadId: string) => ['textos-del-anuncio', unidadId] as const;

/**
 * El título y la descripción antes de publicar. Viven en la memoria de las consultas: se puede ir a cambiar una foto y
 * volver, y se borran al publicar o al cerrar la sesión.
 */
export function useTextosPorPublicar(unidadId: string) {
  const cliente = useQueryClient();
  const queryKey = claveEscrito(unidadId);
  const { data = SIN_ESCRIBIR } = useQuery<TextosEscritos>({ queryKey, queryFn: skipToken, gcTime: Infinity });
  return {
    textos: data,
    escribir: (parte: Partial<TextosEscritos>) =>
      void cliente.setQueryData<TextosEscritos>(queryKey, (antes) => ({ ...SIN_ESCRIBIR, ...antes, ...parte })),
    borrar: () => cliente.removeQueries({ queryKey }),
  };
}
