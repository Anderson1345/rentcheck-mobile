import { useLocalSearchParams } from 'expo-router';

import { ErrorApi } from '@/api/cliente';
import { EstadoMensaje } from '@/componentes/v6/EstadoMensaje';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { DetalleArreglo } from '@/componentes/v6/arreglos/DetalleArreglo';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useSolicitud } from '@/consultas/mantenimiento';

// Un arreglo (v6, pantalla 33). Nombre propio: dos grupos de rutas no
// pueden compartir URL (el del inquilino es /solicitud/[id]). El adjunto vuelve a pedir la solicitud
// antes de mostrarse: su URL firmada caduca.
export default function MantenimientoDetalle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = useSolicitud(id);
  const { data: solicitud, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver('/mantenimiento');

  if (error instanceof ErrorApi && error.status === 404) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Un arreglo" onVolver={volver} />}>
        <EstadoMensaje
          titulo="No encontrado"
          mensaje="Este arreglo no existe o no tienes acceso a él."
        />
      </Pantalla>
    );
  }
  if (solicitud === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Un arreglo" onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="el arreglo" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }
  // El detalle pone su propio marco: con pie fijo para el cambio de estado.
  return (
    <DetalleArreglo
      arreglo={solicitud}
      onVolver={volver}
      // Con throwOnError un fallo de red llega al adjunto como "No pudimos abrir el adjunto".
      refrescar={async () => (await refetch({ throwOnError: true })).data}
    />
  );
}
