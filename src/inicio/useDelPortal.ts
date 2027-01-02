import { useMisAnuncios } from '../consultas/anuncios';
import { useEstadoPortal } from '../consultas/capacidades';
import { useConversaciones } from '../consultas/conversaciones';
import { useRefrescarAlEnfocar } from '../consultas/enfoque';
import { alguienPregunto, tareasDelPortal } from './delPortal';
import type { Tarea } from './cola';

export interface PortalEnInicio {
  tareas: Tarea[];
  /**
   * Inicio no pasa de cuatro peticiones (Panel, avisos, anuncios y una más). Si alguien preguntó, esa es la de las
   * conversaciones, que dice la visita de hoy: lo que solo agrega detalle usa lo que ya esté en memoria.
   */
  sinMasPeticiones: boolean;
  refrescar: () => Promise<unknown>;
}

/** `hayUnidades`: sin ninguna no puede haber anuncios, y no se pide nada. */
export function useDelPortal(hayUnidades: boolean): PortalEnInicio {
  const portal = useEstadoPortal();
  const activo = portal === 'activo' && hayUnidades;
  const anuncios = useMisAnuncios(activo);
  const suyos = activo && Array.isArray(anuncios.data) ? anuncios.data : [];
  const preguntaron = alguienPregunto(suyos);
  const conversaciones = useConversaciones('arrendador', { habilitada: preguntaron });
  useRefrescarAlEnfocar({
    isStale: activo && anuncios.isStale,
    isError: activo && anuncios.isError,
    refetch: anuncios.refetch,
  });
  useRefrescarAlEnfocar({
    isStale: preguntaron && conversaciones.isStale,
    isError: preguntaron && conversaciones.isError,
    refetch: conversaciones.refetch,
  });
  const paginas = preguntaron ? conversaciones.data?.pages : undefined;
  return {
    // En cada pintada: la hora de una visita pasa con la pantalla abierta.
    tareas: activo
      ? tareasDelPortal(
          {
            anuncios: suyos,
            conversaciones: paginas?.flatMap((p) => p.items),
            hayMas: conversaciones.hasNextPage,
          },
          new Date(),
        )
      : [],
    sinMasPeticiones: portal === 'cargando' || (activo && anuncios.isPending) || preguntaron,
    refrescar: async () => {
      if (!activo) return;
      await Promise.all([anuncios.refetch(), preguntaron ? conversaciones.refetch() : null]);
    },
  };
}
