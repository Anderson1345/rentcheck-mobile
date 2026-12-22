import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CabeceraContrato } from '@/componentes/v2/inquilino/PanelContrato';
import { BotonInquilino as Boton } from '@/componentes/v2/inquilino/BaseInquilino';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import {
  AvisoVinculacionPendiente,
  EsqueletoMiPanel,
} from '@/componentes/inquilino/PortalInquilino';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { InicioContrato } from '@/componentes/v5/inquilino/InicioContrato';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useSesion } from '@/sesion/SesionProvider';
import { espaciado, v2 } from '@/tema';

// Entrada del inquilino (v5, RD5-7): el contrato elegido y la campana; debajo, cómo va su mes y qué
// hacer (ver InicioContrato).
export default function MiPanel() {
  const router = useRouter();
  const cliente = useQueryClient();
  const { bottom } = useSafeAreaInsets();
  const { usuario } = useSesion();
  const { lista, contratoId, contrato } = useContratoSeleccionado();
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(lista);

  async function arrastrar() {
    setRefrescando(true);
    try {
      // "inquilino" incluye panel, detalle, estado de cuenta, pagos, recibos y alertas del inquilino.
      await cliente.invalidateQueries({ queryKey: clavesInquilino.todos });
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <View style={estilos.pantalla}>
      <View style={estilos.cabecera}>
        <CabeceraContrato contrato={contrato} nombre={usuario?.nombre} mostrarCampana />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
        contentContainerStyle={[estilos.contenido, { paddingBottom: bottom + espaciado.xl }]}
      >
        <View style={estilos.margen}>
          <AvisoSinConexion hayDatos={contrato !== null} />
          <AvisoVinculacionPendiente />
        </View>
        {lista.data === undefined && lista.isPending ? (
          <View style={estilos.margen}>
            <EsqueletoMiPanel />
          </View>
        ) : lista.data === undefined ? (
          <View style={estilos.margen}>
            <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
          </View>
        ) : contratoId === null || contrato === null ? (
          <View style={estilos.margen}>
            <EstadoMensaje
              titulo="Aún no tienes contratos"
              mensaje="Agrega tu contrato con el código que te dio tu arrendador."
            >
              <Boton
                titulo="Agregar contrato con código"
                variante="acento"
                ancho="completo"
                onPress={() => router.push('/agregar-contrato')}
              />
            </EstadoMensaje>
          </View>
        ) : (
          <InicioContrato key={contratoId} contrato={contrato} />
        )}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { paddingTop: 22, paddingHorizontal: 22, paddingBottom: 12, gap: 4 },
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { gap: espaciado.lg, flexGrow: 1 },
  margen: { paddingHorizontal: 22 },
});
