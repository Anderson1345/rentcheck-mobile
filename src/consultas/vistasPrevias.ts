// Vistas previas de incremento y prórroga (P1-A2, B-90): solo lectura, sin guardar nada. Cada valor
// pedido (porcentaje o meses) tiene su propia clave: una respuesta que llega tarde se guarda en SU clave y
// no pisa lo que se muestra para el valor actual. Dependen de la fecha de hoy (el incremento rige desde
// hoy) y no se reutilizan entre visitas: staleTime 0 y, mientras se vuelve a pedir, cuentan como cargando.
import { useQuery } from '@tanstack/react-query';

import { obtenerVistaPreviaIncremento, obtenerVistaPreviaProrroga } from '../api/contratos';

export const clavesVistasPrevias = {
  incremento: (id: string, porcentaje: number | undefined) =>
    ['vistas-previas', 'incremento', id, porcentaje ?? 'ipc'] as const,
  prorroga: (id: string, meses: number | undefined) =>
    ['vistas-previas', 'prorroga', id, meses ?? 'inicial'] as const,
};

/** `porcentaje` undefined = el IPC del año anterior. `habilitada` false = no se pide (valor ilegible). */
export function useVistaPreviaIncremento(
  id: string,
  porcentaje: number | undefined,
  habilitada: boolean,
) {
  return useQuery({
    queryKey: clavesVistasPrevias.incremento(id, porcentaje),
    queryFn: () => obtenerVistaPreviaIncremento(id, porcentaje),
    enabled: habilitada,
    staleTime: 0,
    retry: false,
  });
}

/** `meses` undefined = el término inicial del contrato. */
export function useVistaPreviaProrroga(id: string, meses: number | undefined, habilitada: boolean) {
  return useQuery({
    queryKey: clavesVistasPrevias.prorroga(id, meses),
    queryFn: () => obtenerVistaPreviaProrroga(id, meses),
    enabled: habilitada,
    staleTime: 0,
    retry: false,
  });
}
