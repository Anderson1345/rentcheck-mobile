import { CabeceraContrato } from '@/componentes/v2/inquilino/PanelContrato';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonInquilino as Boton } from '@/componentes/v2/inquilino/BaseInquilino';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { Titular } from '@/componentes/v5/Titular';
import { ListaSolicitudes } from '@/componentes/v5/arreglos/ListaSolicitudes';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { espaciado, v2 } from '@/tema';

// Solicitudes de mantenimiento del inquilino, del contrato seleccionado: lista por "Abiertas" y
// "Resueltas", y "Nueva solicitud" solo con contrato ACTIVO. El cambio de estado avisa por la campana
// (B-18), pero la lista no se actualiza sola: se vuelve a pedir al abrir, al volver a enfocar y al arrastrar.
export default function SolicitudesInquilino() {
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
        {contrato ? <CabeceraContrato contrato={contrato} /> : null}
        <Titular>Solicitudes</Titular>
      </View>
      <View style={estilos.cuerpo}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
          contentContainerStyle={[estilos.contenido, { paddingBottom: bottom + espaciado.xl }]}
        >
          <AvisoSinConexion hayDatos={contrato !== null} />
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
            <ListaSolicitudes key={contrato.id} contrato={contrato} />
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
