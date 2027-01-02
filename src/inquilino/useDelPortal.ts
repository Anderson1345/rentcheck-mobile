import { usePortalActivo } from '../consultas/capacidades';
import { useConversaciones } from '../consultas/conversaciones';
import { useRefrescarAlEnfocar } from '../consultas/enfoque';
import { pendientesDelPortal } from './delPortal';
import type { PendienteInquilino } from './pendientes';

/** Una sola petición, la misma lista de Mensajes, y solo con el portal activo. Si falla, el Inicio sigue sin ella. */
export function usePendientesDelPortal(habilitada: boolean): PendienteInquilino[] {
  const pide = usePortalActivo() && habilitada;
  const { data, isStale, isError, refetch } = useConversaciones('inquilino', { habilitada: pide });
  useRefrescarAlEnfocar({ isStale: pide && isStale, isError: pide && isError, refetch });
  // En cada pintada: la hora de la visita pasa con la pantalla abierta.
  return pide ? pendientesDelPortal(data?.pages.flatMap((p) => p.items) ?? [], new Date()) : [];
}
