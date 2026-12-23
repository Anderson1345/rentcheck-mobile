import { CabeceraContrato } from '@/componentes/v5/inquilino/CabeceraContrato';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Boton } from '@/componentes/v5/Boton';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { Titular } from '@/componentes/v5/Titular';
import { ListaSolicitudes } from '@/componentes/v5/arreglos/ListaSolicitudes';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { espaciado, v5 } from '@/tema';

// Solicitudes de mantenimiento del inquilino, del contrato seleccionado: lista por "Abiertas" y
// "Resueltas", y "Nueva solicitud" solo con contrato ACTIVO. El cambio de estado avisa por la campana
// (B-18), pero la lista no se actualiza sola: se vuelve a pedir al abrir, al volver a enfocar y al arrastrar.
export default function SolicitudesInquilino() {
  const router = useRouter();
  const cliente = useQueryClient();
  const { top, bottom } = useSafeAreaInsets();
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
      <View style={[estilos.cabecera, { paddingTop: top + 20 }]}>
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
  cabecera: { paddingHorizontal: 22, gap: 4 },
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  cuerpo: { flex: 1, paddingHorizontal: 22, paddingTop: 16 },
  contenido: { gap: espaciado.md, flexGrow: 1 },
});
