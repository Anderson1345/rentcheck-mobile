import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { FilaInmueble } from '@/componentes/inmuebles/FilaInmueble';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { PestanasTexto } from '@/componentes/v2/PestanasTexto';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import {
  conteosDeFiltros,
  filtrarInmuebles,
  type FiltroInmuebles,
  resumenDeLista,
  unidadesConEstado,
} from '@/inmuebles/presentacion';
import { v2 } from '@/tema';

// Inmuebles v2 (RD3-1): título con «+ Agregar», un resumen («3 inmuebles · 8 unidades · 1 libre»), pestañas de
// texto (todos, con pendientes, libres) y una fila por inmueble con su fachada. El estado de cada unidad
// sale del Panel; sin Panel (cargando o con error) la lista se ve igual, sin estados ni pestañas.
export default function Inmuebles() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = useInmuebles();
  const panel = usePanelArrendador();
  const { data, isPending, isError, error, refetch } = consulta;
  const [refrescando, setRefrescando] = useState(false);
  const [filtro, setFiltro] = useState<FiltroInmuebles>('TODOS');
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), panel.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const agregar = () => router.push('/inmueble/nuevo');
  const inmuebles = data ?? [];
  const datosPanel = panel.data;
  const conteos = conteosDeFiltros(inmuebles, datosPanel);
  const visibles = filtrarInmuebles(inmuebles, datosPanel, filtro);
  const conPestanas = datosPanel !== undefined && inmuebles.length > 0;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 24, paddingBottom: bottom + 32 }]}
    >
      <View style={estilos.titulo}>
        <TextoV2 variante="tituloPantalla" accessibilityRole="header" style={estilos.textoTitulo}>
          Inmuebles
        </TextoV2>
        <Pressable
          testID="agregar-inmueble"
          accessibilityRole="button"
          accessibilityLabel="Agregar inmueble"
          onPress={agregar}
          style={estilos.agregar}
        >
          <TextoV2 variante="enlace" style={estilos.textoAgregar}>
            + Agregar
          </TextoV2>
        </Pressable>
      </View>
      {data ? (
        <TextoV2 variante="cuerpoMedio" color={v2.colores.textoSec} cifras testID="resumen-inmuebles">
          {resumenDeLista(inmuebles, datosPanel)}
        </TextoV2>
      ) : null}

      {data === undefined && isPending ? (
        <View style={estilos.bloque}>
          <EsqueletoV2 filas={4} />
        </View>
      ) : data === undefined && isError ? (
        <View style={[estilos.bloque, estilos.grupo]}>
          <Aviso mensaje={mensajeDeError(error)} />
          <AccionTexto titulo="Reintentar" onPress={() => void refetch()} />
        </View>
      ) : inmuebles.length === 0 ? (
        <View style={estilos.bloque}>
          <EstadoMensaje
            titulo="Aún no tienes inmuebles"
            mensaje="Agrega el primero para empezar a crear contratos. Su unidad principal se crea sola."
          >
            <AccionPrincipal titulo="Agregar inmueble" onPress={agregar} />
          </EstadoMensaje>
        </View>
      ) : (
        <>
          {conPestanas ? (
            <View style={estilos.pestanas}>
              <PestanasTexto
                activa={filtro}
                onCambio={(clave) => setFiltro(clave as FiltroInmuebles)}
                pestanas={[
                  { clave: 'TODOS', etiqueta: 'Todos' },
                  {
                    clave: 'PENDIENTES',
                    etiqueta: `Con pendientes · ${conteos.PENDIENTES}`,
                    etiquetaAccesible: `Con pendientes, ${conteos.PENDIENTES}`,
                  },
                  {
                    clave: 'LIBRES',
                    etiqueta: `Libres · ${conteos.LIBRES}`,
                    etiquetaAccesible: `Libres, ${conteos.LIBRES}`,
                  },
                ]}
              />
            </View>
          ) : null}
          {visibles.length === 0 ? (
            <TextoV2 variante="cuerpo" color={v2.colores.textoTer} style={estilos.vacio}>
              {filtro === 'PENDIENTES'
                ? 'Ningún inmueble tiene unidades en mora.'
                : 'Ningún inmueble tiene unidades libres.'}
            </TextoV2>
          ) : (
            <View testID="lista-inmuebles">
              {visibles.map((inmueble, indice) => (
                <FilaInmueble
                  key={inmueble.id}
                  inmueble={inmueble}
                  unidades={unidadesConEstado(inmueble, datosPanel)}
                  indice={indice}
                  onPress={() =>
                    router.push({ pathname: '/inmueble/[id]', params: { id: inmueble.id } })
                  }
                />
              ))}
            </View>
          )}
          {datosPanel ? <Leyenda /> : null}
        </>
      )}
    </ScrollView>
  );
}

/** Qué significa cada ventana (solo los estados que el Panel entrega por unidad). */
function Leyenda() {
  return (
    <View testID="leyenda-ventanas" style={estilos.leyenda} accessibilityLabel="Al día, en mora, libre">
      {(
        [
          ['pagado', 'al día'],
          ['mora', 'en mora'],
          ['libre', 'libre'],
        ] as const
      ).map(([estado, texto]) => (
        <View key={estado} style={estilos.item}>
          <Ventana estado={estado} tamano="lista" />
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.textoLeyenda}>
            {texto}
          </TextoV2>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, flexGrow: 1 },
  titulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  textoTitulo: { fontSize: 34, letterSpacing: -1.3 },
  agregar: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  textoAgregar: { fontSize: 15 },
  bloque: { marginTop: 20 },
  grupo: { gap: 8 },
  pestanas: { marginTop: 14 },
  vacio: { marginTop: 24 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6, marginTop: 16 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoLeyenda: { fontSize: 13 },
});
