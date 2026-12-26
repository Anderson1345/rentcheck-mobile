import { useLocalSearchParams, useRouter } from 'expo-router';

import { ErrorApi } from '@/api/cliente';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { RevisarPago } from '@/componentes/v6/pagos/RevisarPago';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePago, usePagos } from '@/consultas/pagos';

// Revisar comprobante del arrendador (v6). El nombre es propio: dos grupos de rutas no pueden compartir URL.
export default function PagoDetalle() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = usePago(id);
  const { data: pago, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  // La cola por revisar («1 de 2») se pide a la vez que el pago, con la misma clave
  // que usa la pestaña Pagos: si ya está en caché no hay otra petición.
  usePagos('PENDIENTE');

  const volver = useVolver('/pagos-arrendador');

  // Sin el pago todavía (cargando, error o no existe): el marco con «Volver».
  if (pago === undefined) {
    const noExiste = error instanceof ErrorApi && error.status === 404;
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Revisar el pago" onVolver={volver} />}>
        {noExiste ? (
          <EstadoVacio
            dibujo="recibosolo"
            titulo="Pago no encontrado"
            detalle="Este pago no existe o no tienes acceso a él."
          />
        ) : isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="el pago" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }
  // `key`: al pasar al siguiente comprobante (replace) la pantalla empieza de cero, sin el estado del anterior.
  return (
    <RevisarPago
      key={pago.id}
      pago={pago}
      refrescar={async () => (await refetch()).data}
      alVolver={volver}
      alIrA={(pagoId) => router.replace({ pathname: '/pago/[id]', params: { id: pagoId } })}
    />
  );
}
