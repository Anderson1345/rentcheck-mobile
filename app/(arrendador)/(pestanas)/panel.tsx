import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { EncabezadoPanel } from '@/componentes/panel/EncabezadoPanel';
import { EntradaAsistente } from '@/componentes/panel/EntradaAsistente';
import { RecaudoMes } from '@/componentes/panel/RecaudoMes';
import { RequiereAccion } from '@/componentes/panel/RequiereAccion';
import { TusFachadas } from '@/componentes/panel/TusFachadas';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { useIaActiva } from '@/consultas/capacidades';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import { v2 } from '@/tema';

// Panel del arrendador v2 «Ventanas encendidas» (RD2): el recaudo del mes como cifra protagonista, lo que
// pide acción hoy (comprobantes, mora, vencimientos…) y las fachadas de sus inmuebles, con lo que calcula
// el servidor, sin recalcular nada en la app. El año, los ingresos por inmueble y la ocupación por unidad
// viven en Ingresos y cartera. "Cerrar sesión" vive en Más. Se refresca al enfocar (si los datos ya están
// viejos) y al arrastrar; no hay intervalo.
export default function PanelArrendador() {
  const { top, bottom } = useSafeAreaInsets();
  const consulta = usePanelArrendador();
  const { data: panel } = consulta;
  const iaActiva = useIaActiva();
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 22, paddingBottom: bottom + 32 }]}
    >
      <EncabezadoPanel panel={panel} />
      {iaActiva ? <EntradaAsistente /> : null}
      {panel === undefined ? (
        consulta.isPending ? (
          <EsqueletoPanel />
        ) : (
          <View style={estilos.error}>
            <ErrorConReintento
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          </View>
        )
      ) : (
        <>
          <RecaudoMes panel={panel} />
          <RequiereAccion panel={panel} />
          <TusFachadas ocupacion={panel.ocupacion} />
        </>
      )}
    </ScrollView>
  );
}

/** Mientras carga: un bloque por sección (cifra, filas y fachadas). */
function EsqueletoPanel() {
  return (
    <View style={estilos.esqueleto}>
      <EsqueletoV2 filas={1} />
      <EsqueletoV2 filas={3} />
      <EsqueletoV2 filas={1} />
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22 },
  error: { marginTop: 20 },
  esqueleto: { marginTop: 20, gap: 20 },
});
