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
import { Ceja } from '@/componentes/v5/Ceja';
import { MisPagosContrato } from '@/componentes/v5/inquilino/MisPagosContrato';
import { Titular } from '@/componentes/v5/Titular';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInquilino } from '@/consultas/inquilino';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { espaciado, v2 } from '@/tema';

// Mis pagos del inquilino (v5, RD5-8d): la cabecera compartida del contrato y, debajo, el cuaderno de
// pagos con sus recibos (ver MisPagosContrato).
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
        {contrato ? <CabeceraContrato contrato={contrato} /> : null}
      </View>
      <View style={estilos.cuerpo}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
          contentContainerStyle={[estilos.contenido, { paddingBottom: bottom + espaciado.xl }]}
        >
          <View>
            {contrato ? (
              <Ceja>{`${contrato.unidad.nombre} · ${contrato.inmueble.direccion}`}</Ceja>
            ) : null}
            <Titular>Mis pagos</Titular>
          </View>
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
            <MisPagosContrato key={contrato.id} contrato={contrato} />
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
