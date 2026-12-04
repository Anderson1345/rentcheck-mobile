import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CabeceraContrato, PanelDelContrato } from '@/componentes/v2/inquilino/PanelContrato';
import { BotonInquilino as Boton } from '@/componentes/v2/inquilino/BaseInquilino';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import {
  AvisoVinculacionPendiente,
  ErrorConReintento,
  EsqueletoMiPanel,
} from '@/componentes/inquilino/PortalInquilino';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { useSesion } from '@/sesion/SesionProvider';
import { espaciado, v2 } from '@/tema';

// Entrada del inquilino (R3-B, maqueta PanelInquilino): saludo, el contrato elegido (píldora que abre
// "Mis contratos") y la campana; debajo, el panel del contrato. Todo es de solo lectura.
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
      // "inquilino" incluye panel, detalle, estado de cuenta, solicitudes y alertas del inquilino.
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
      <View style={estilos.cuerpo}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
          contentContainerStyle={[estilos.contenido, { paddingBottom: bottom + espaciado.xl }]}
        >
          <AvisoVinculacionPendiente />
          {lista.data === undefined && lista.isPending ? (
            <EsqueletoMiPanel />
          ) : lista.data === undefined ? (
            <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
          ) : contratoId === null || contrato === null ? (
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
          ) : (
            <PanelDelContrato key={contratoId} contrato={contrato} />
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { paddingTop: 22, paddingHorizontal: 22, gap: 4 },
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  cuerpo: { flex: 1, paddingHorizontal: 22, paddingTop: 16 },
  contenido: { gap: espaciado.lg, flexGrow: 1 },
});
