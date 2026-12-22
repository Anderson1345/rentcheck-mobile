import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { FichaInmuebleV5 } from '@/componentes/v5/inmuebles/FichaInmuebleV5';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { Titular } from '@/componentes/v5/Titular';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { Segmento } from '@/componentes/v5/Segmento';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { fotoRenovada } from '@/inmuebles/fotoRenovada';
import {
  conteosDeFiltros,
  filtrarInmuebles,
  type FiltroInmuebles,
  resumenDeLista,
  unidadesConEstado,
} from '@/inmuebles/presentacion';
import { v2, v5 } from '@/tema';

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
  const datosPanel = panel.isError ? undefined : panel.data;
  const conteos = conteosDeFiltros(inmuebles, datosPanel);
  const visibles = filtrarInmuebles(inmuebles, datosPanel, datosPanel ? filtro : 'TODOS');
  const conPestanas = datosPanel !== undefined && inmuebles.length > 0;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: top + 24, paddingBottom: bottom + 32 },
      ]}
    >
      <View style={estilos.titulo}>
        <View style={estilos.encabezado}>
          {data ? (
            <Ceja testID="resumen-inmuebles">{resumenDeLista(inmuebles, undefined)}</Ceja>
          ) : null}
          <Titular>Inmuebles</Titular>
        </View>
        <Boton
          titulo="Agregar"
          icono="anadir"
          testID="agregar-inmueble"
          accessibilityLabel="Agregar inmueble"
          onPress={agregar}
        />
      </View>

      <AvisoSinConexion hayDatos={data !== undefined} style={estilos.sinSenal} />
      {data === undefined && isPending ? (
        <View style={estilos.bloque}>
          <EsqueletoV2 filas={4} />
        </View>
      ) : data === undefined && isError ? (
        <View style={[estilos.bloque, estilos.grupo]}>
          <Aviso mensaje={mensajeDeError(error)} />
          <BotonTexto titulo="Reintentar" onPress={() => void refetch()} />
        </View>
      ) : inmuebles.length === 0 ? (
        <View style={estilos.bloque}>
          <EstadoVacio
            titulo="Aún no tienes inmuebles"
            detalle="Agrega el primero para empezar a crear contratos. Su unidad principal se crea sola."
            accion={{ titulo: 'Agregar inmueble', onPress: agregar }}
          />
        </View>
      ) : (
        <>
          {conPestanas ? (
            <View style={estilos.pestanas}>
              <Segmento
                activa={filtro}
                onCambiar={setFiltro}
                accessibilityLabel="Filtrar inmuebles"
                opciones={[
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
              {visibles.map((inmueble) => (
                <FichaInmuebleV5
                  key={inmueble.id}
                  inmueble={inmueble}
                  unidades={unidadesConEstado(inmueble, datosPanel)}
                  conPanel={datosPanel !== undefined}
                  renovarUri={async () => {
                    const nuevaLista = await refetch({ cancelRefetch: false });
                    return fotoRenovada(
                      inmueble.foto_portada_url,
                      nuevaLista.data?.find((i) => i.id === inmueble.id)?.foto_portada_url,
                    );
                  }}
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
    <View
      testID="leyenda-ventanas"
      style={estilos.leyenda}
      accessibilityLabel="Al día, en mora, libre"
    >
      {(
        [
          ['pagado', 'al día'],
          ['mora', 'en mora'],
          ['libre', 'libre'],
        ] as const
      ).map(([estado, texto]) => (
        <View key={estado} style={estilos.item}>
          <Ventana estado={estado} tamano="lista" />
          <TextoV2
            variante="filaSubtitulo"
            color={v2.colores.textoTer}
            style={estilos.textoLeyenda}
          >
            {texto}
          </TextoV2>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, flexGrow: 1 },
  titulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  encabezado: { flex: 1, gap: 4 },
  bloque: { marginTop: 20 },
  sinSenal: { marginTop: 14 },
  grupo: { gap: 8 },
  pestanas: { marginTop: 14 },
  vacio: { marginTop: 24 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6, marginTop: 16 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoLeyenda: { fontSize: 13 },
});
