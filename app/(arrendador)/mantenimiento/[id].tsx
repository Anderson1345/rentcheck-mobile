import { useLocalSearchParams } from 'expo-router';

import { ErrorApi } from '@/api/cliente';
import { Boton } from '@/componentes/v5/Boton';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { DetalleSolicitudArrendador } from '@/componentes/v5/arreglos/DetalleSolicitudArrendador';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useSolicitud } from '@/consultas/mantenimiento';

// Detalle de una solicitud de mantenimiento del arrendador. Nombre propio: dos grupos de rutas no
// pueden compartir URL (el del inquilino es /solicitud/[id]). El adjunto vuelve a pedir la solicitud
// antes de mostrarse: su URL firmada caduca.
export default function MantenimientoDetalle() {
  const volver = useVolver('/mantenimiento');
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = useSolicitud(id);
  const { data: solicitud, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);

  if (error instanceof ErrorApi && error.status === 404) {
    return (
      <PantallaV5 titulo="Solicitud" respaldo="/mantenimiento">
        <EstadoMensaje
          titulo="Solicitud no encontrada"
          mensaje="Esta solicitud no existe o no tienes acceso a ella."
        >
          <Boton titulo="Volver" onPress={volver} />
        </EstadoMensaje>
      </PantallaV5>
    );
  }
  if (solicitud === undefined) {
    return (
      <PantallaV5 titulo="Solicitud" respaldo="/mantenimiento">
        {isPending ? (
          <EsqueletoCarga filas={4} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }
  // El detalle pone su propio marco: con pie fijo para el cambio de estado.
  return (
    <DetalleSolicitudArrendador
      solicitud={solicitud}
      // Con throwOnError un fallo de red llega al adjunto como "No pudimos abrir el adjunto".
      refrescar={async () => (await refetch({ throwOnError: true })).data}
    />
  );
}
