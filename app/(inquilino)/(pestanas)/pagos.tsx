import { CabeceraContrato } from '@/componentes/v2/inquilino/PanelContrato';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonInquilino as Boton } from '@/componentes/v2/inquilino/BaseInquilino';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { PagosContrato } from '@/componentes/v2/inquilino/PagosContrato';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { espaciado, v2 } from '@/tema';

// Pagos del inquilino (rediseño R4-A): la píldora del contrato (la de Mi panel), el período protagonista
// con su acción, el recaudo en una línea (solo contrato ACTIVO) y el historial de pagos reportados.
export default function PagosInquilino() {
  const router = useRouter();
  const cliente = useQueryClient();
  const { bottom } = useSafeAreaInsets();
  const { lista, contrato } = useContratoSeleccionado();
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(lista);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await cliente.invalidateQueries({ queryKey: clavesInquilino.todos });
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <View style={estilos.pantalla}>
      <View style={estilos.cabecera}>
        <TextoV2 variante="tituloPantalla" accessibilityRole="header">Pagos</TextoV2>
        <TextoV2 variante="filaSubtitulo">Reportar aquí no mueve dinero: avisa a tu arrendador que ya transferiste.</TextoV2>
        {contrato ? <CabeceraContrato contrato={contrato} /> : null}
      </View>
      <View style={estilos.cuerpo}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
          contentContainerStyle={[estilos.contenido, { paddingBottom: bottom + espaciado.xl }]}
        >
          {lista.data === undefined && lista.isPending ? (
            <EsqueletoCarga filas={3} />
          ) : lista.data === undefined ? (
            <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
          ) : contrato === null ? (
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
            <PagosContrato key={contrato.id} contrato={contrato} />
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
  contenido: { gap: espaciado.md, flexGrow: 1 },
});
