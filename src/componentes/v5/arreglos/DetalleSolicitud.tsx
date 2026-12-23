import { View } from 'react-native';
import type { SolicitudInquilino } from '@/api/mantenimiento';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { estadoYFecha } from './textos';
import { AdjuntoSolicitud, type AdjuntoFresco } from './AdjuntoArreglo';

export function DetalleSolicitud({
  solicitud,
  refrescar,
}: {
  solicitud: SolicitudInquilino;
  refrescar: () => Promise<AdjuntoFresco | null | undefined>;
}) {
  const adjunto = (
    <AdjuntoSolicitud
      solicitudId={solicitud.id}
      tipo={solicitud.adjunto_tipo}
      url={solicitud.adjunto_url}
      obtenerFresco={refrescar}
    />
  );
  return (
    <>
      {solicitud.adjunto_tipo === 'IMAGEN' ? adjunto : null}
      <View testID="protagonista-solicitud">
        <Titular nivel="seccion">{solicitud.descripcion}</Titular>
        <Ceja>{estadoYFecha(solicitud.estado, solicitud.creado_en)}</Ceja>
      </View>
      {solicitud.adjunto_tipo !== 'IMAGEN' ? adjunto : null}
    </>
  );
}
