import { useLocalSearchParams, useRouter } from 'expo-router';

import { ErrorApi } from '@/api/cliente';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { Boton } from '@/componentes/v5/Boton';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { RevisarComprobante } from '@/componentes/v5/pagos/RevisarComprobante';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePago, usePagos } from '@/consultas/pagos';

// Revisar comprobante del arrendador (RD5-1). El nombre es propio: dos grupos de rutas no pueden compartir URL.
export default function PagoDetalle() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = usePago(id);
  const { data: pago, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  // La cola por revisar («Comprobante N de M · Siguiente») se pide a la vez que el pago, con la misma clave
  // que usa la pestaña Pagos: si ya está en caché no hay otra petición.
  usePagos('PENDIENTE');

  const volver = useVolver('/pagos-arrendador');

  // Sin el pago todavía (cargando, error o no existe): el marco con «Volver».
  if (pago === undefined) {
    const noExiste = error instanceof ErrorApi && error.status === 404;
    return (
      <PantallaV5 titulo="Revisar comprobante" respaldo="/pagos-arrendador">
        {noExiste ? (
          <EstadoMensaje
            titulo="Pago no encontrado"
            mensaje="Este pago no existe o no tienes acceso a él."
          >
            <Boton titulo="Volver" onPress={volver} />
          </EstadoMensaje>
        ) : isPending ? (
          <EsqueletoV2 filas={4} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }
  // `key`: al pasar al siguiente comprobante (replace) la pantalla empieza de cero, sin el estado del anterior.
  return (
    <RevisarComprobante
      key={pago.id}
      pago={pago}
      refrescar={async () => (await refetch()).data}
      alVolver={volver}
      alIrA={(pagoId) => router.replace({ pathname: '/pago/[id]', params: { id: pagoId } })}
    />
  );
}
