import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '@/api/cliente';
import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { VolverV2 } from '@/componentes/v2/VolverV2';
import { RevisarComprobante } from '@/componentes/v5/pagos/RevisarComprobante';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePago, usePagos } from '@/consultas/pagos';
import { v2 } from '@/tema';

// Revisar comprobante del arrendador (RD5-1). El nombre es propio: dos grupos de rutas no pueden compartir URL.
export default function PagoDetalle() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = usePago(id);
  const { data: pago, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  // La cola por revisar («Comprobante N de M · Siguiente») se pide a la vez que el pago, con la misma clave
  // que usa la pestaña Pagos: si ya está en caché no hay otra petición.
  usePagos('PENDIENTE');

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/pagos-arrendador');
  }

  // Sin el pago todavía (cargando, error o no existe): el mismo marco con el enlace de volver.
  if (pago === undefined) {
    const noExiste = error instanceof ErrorApi && error.status === 404;
    return (
      <View style={estilos.pantalla}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            estilos.contenido,
            { paddingTop: top + 8, paddingBottom: bottom + 32 },
          ]}
        >
          <VolverV2 titulo="Pagos" onPress={volver} />
          {noExiste ? (
            <View style={estilos.bloque}>
              <TextoV2 variante="tituloFila" accessibilityRole="header">
                Pago no encontrado
              </TextoV2>
              <TextoV2 variante="cuerpo" color={v2.colores.textoSec}>
                Este pago no existe o no tienes acceso a él.
              </TextoV2>
              <AccionPrincipal titulo="Volver" onPress={volver} />
            </View>
          ) : isPending ? (
            <EsqueletoV2 filas={4} />
          ) : (
            <ErrorConReintento error={error} onReintentar={() => void refetch()} />
          )}
        </ScrollView>
      </View>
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

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, gap: 18 },
  bloque: { gap: 12, paddingTop: 12 },
});
