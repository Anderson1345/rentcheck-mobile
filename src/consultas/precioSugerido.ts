import { useMutation } from '@tanstack/react-query';

import { pedirPrecioSugerido, type SolicitudPrecio } from '../api/precioSugerido';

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
