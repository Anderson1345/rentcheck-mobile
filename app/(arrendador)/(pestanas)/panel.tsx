import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { CabeceraInicio } from '@/componentes/v5/inicio/CabeceraInicio';
import { PorHacer } from '@/componentes/v5/inicio/PorHacer';
import { TusInmuebles } from '@/componentes/v5/inicio/TusInmuebles';
import { useIaActiva } from '@/consultas/capacidades';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { useSesion } from '@/sesion/SesionProvider';
import { v5 } from '@/tema';

// Inicio del arrendador v5 (RD5-3) como cola de tareas: arriba, lo aprobado del mes sobre lo esperado; luego
// lo que hay por hacer (revisar, cobrar, arreglos, contratos) y sus inmuebles. Todo sale del servidor, sin
// recalcular nada en la app. Se refresca al enfocar (si los datos ya están viejos) y al arrastrar; no hay
// intervalo. La mora por contrato vive en Cobrar y el año en Ingresos.
export default function PanelArrendador() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { usuario } = useSesion();
  const consulta = usePanelArrendador();
  const inmuebles = useInmuebles();
  const { data: panel } = consulta;
  const iaActiva = useIaActiva();
  const [refrescando, setRefrescando] = useState(false);
  const [enfocada, setEnfocada] = useState(false);

  // La hora y la batería en claro solo mientras esta pestaña está al frente (la cabecera es de tinta).
  useFocusEffect(
    useCallback(() => {
      setEnfocada(true);
      return () => setEnfocada(false);
    }, []),
  );
  useRefrescarAlEnfocar(inmuebles);
  useRefrescarAlEnfocar(consulta);

  const renovarInmuebles = async () => (await inmuebles.refetch()).data;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <View style={estilos.pantalla}>
      {enfocada ? <StatusBar style="light" /> : null}
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
        contentContainerStyle={{ paddingBottom: bottom + 32 }}
      >
        <CabeceraInicio
          panel={panel}
          nombre={usuario?.nombre ?? ''}
          inmuebles={inmuebles.data}
          renovarInmuebles={renovarInmuebles}
        />
        <View style={estilos.cuerpo}>
          <AvisoSinConexion hayDatos={panel !== undefined} />
          {panel === undefined ? (
            consulta.isPending ? (
              <View>
                <EsqueletoV2 filas={3} />
                <EsqueletoV2 filas={1} />
              </View>
            ) : (
              <ErrorConReintento
                error={consulta.error}
                onReintentar={() => void consulta.refetch()}
              />
            )
          ) : (
            <>
              <PorHacer panel={panel} />
              {iaActiva ? (
                <BotonTexto
                  titulo="Preguntar al asistente"
                  icono="flecha"
                  iconoAlFinal
                  onPress={() => router.push('/asistente-arrendador')}
                />
              ) : null}
              <TusInmuebles
                ocupacion={panel.ocupacion}
                inmuebles={inmuebles.data}
                renovarInmuebles={() => void inmuebles.refetch()}
              />
            </>
          )}
        </View>
      </ScrollView>
      {/* Al desplazar, la barra de estado sigue sobre tinta. */}
      <View pointerEvents="none" style={[estilos.barraEstado, { height: top }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  cuerpo: {
    marginTop: -24,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: v5.colores.crema,
    paddingTop: 24,
    paddingHorizontal: 22,
    gap: 22,
  },
  barraEstado: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: v5.colores.tinta,
  },
});
