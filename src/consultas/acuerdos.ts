import { useQuery } from '@tanstack/react-query';

import {
  documentoDeAcuerdo,
  listarAcuerdos,
  previaDeAcuerdo,
  type PropuestaDeAcuerdo,
} from '../api/acuerdos';
import type { RolDePago } from '../api/pagos';
import { clavesContratos, STALE_TIME_DOCUMENTOS_MS } from './contratos';
import { clavesInquilino } from './inquilino';

const raiz = (rol: RolDePago, contratoId: string) =>
  [
    ...(rol === 'arrendador' ? clavesContratos.todos : clavesInquilino.todos),
    'acuerdos',
    contratoId,
  ] as const;

/** Los acuerdos y lo que se puede meter en uno. Un servidor viejo no conoce la ruta: sin datos, no se ofrece. */
export function useAcuerdos(rol: RolDePago, contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: raiz(rol, contratoId),
    queryFn: () => listarAcuerdos(rol, contratoId),
    staleTime: 30_000,
    enabled: habilitada,
  });
}

/** Cómo quedarían las cuotas. `null`: todavía no hay una propuesta completa. */
export function usePreviaDeAcuerdo(
  rol: RolDePago,
  contratoId: string,
  propuesta: PropuestaDeAcuerdo | null,
) {
  return useQuery({
    queryKey: [...raiz(rol, contratoId), 'previa', propuesta] as const,
    queryFn: () => previaDeAcuerdo(rol, contratoId, propuesta as PropuestaDeAcuerdo),
    enabled: propuesta !== null,
    // Lo que se propone sale de lo último que dijo el servidor.
    staleTime: 0,
    retry: false,
  });
}

/** Trae una URL firmada: solo en memoria, y se vuelve a pedir para abrirla. */
export function useDocumentoDeAcuerdo(rol: RolDePago, contratoId: string, acuerdoId: string) {
  return useQuery({
    queryKey: [...raiz(rol, contratoId), 'documento', acuerdoId] as const,
    queryFn: () => documentoDeAcuerdo(rol, contratoId, acuerdoId),
    staleTime: STALE_TIME_DOCUMENTOS_MS,
    retry: false,
  });
}
