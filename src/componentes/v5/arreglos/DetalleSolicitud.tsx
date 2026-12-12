import { View } from 'react-native';
import type { SolicitudInquilino } from '@/api/mantenimiento';
import { formatearFechaCorta } from '@/utilidades/fechas';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { estadoArreglo } from './textos';
import { AdjuntoSolicitud, type AdjuntoFresco } from './AdjuntoArreglo';

export function DetalleSolicitud({ solicitud, refrescar }: {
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
        <Titular>{solicitud.descripcion}</Titular>
        <Ceja>{'Enviado · ' + estadoArreglo[solicitud.estado].toLowerCase()}</Ceja>
        <Ceja>{'Creada el ' + formatearFechaCorta(solicitud.creado_en)}</Ceja>
      </View>
      {solicitud.adjunto_tipo !== 'IMAGEN' ? adjunto : null}
    </>
  );
}
