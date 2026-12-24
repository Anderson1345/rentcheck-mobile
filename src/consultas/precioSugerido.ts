import { useMutation, useQuery } from '@tanstack/react-query';

import { obtenerTopeCanon, pedirPrecioSugerido, type SolicitudPrecio } from '../api/precioSugerido';

/**
 * Se pide a mano y la respuesta no se guarda: se suelta un segundo después de salir de la pantalla. No en 0: si se
 * sale mientras calcula, TanStack Query volvería a intentar soltarla sin descanso hasta que respondiera el servidor.
 */
export function usePrecioSugerido(unidadId: string) {
  return useMutation({
    mutationFn: (datos: SolicitudPrecio) => pedirPrecioSugerido(unidadId, datos),
    gcTime: 1000,
  });
}

/** El canon máximo legal de una vivienda, en centavos; null mientras no se sepa o si el servidor no lo puede calcular. */
export function useTopeCanon(unidadId: string | null): number | null {
  const { data } = useQuery({
    queryKey: ['tope-canon', unidadId],
    queryFn: () => obtenerTopeCanon(unidadId!),
    enabled: unidadId !== null,
    // Sale del avalúo del inmueble, que se puede cambiar en cualquier momento.
    staleTime: 0,
    retry: false,
  });
  return data?.aplica ? data.tope_centavos : null;
}
