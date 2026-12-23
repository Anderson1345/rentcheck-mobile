import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ContratoResumen } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { Boton } from '@/componentes/v5/Boton';
import { Ceja } from '@/componentes/v5/Ceja';
import { FilaBorradorV5, FilaContratoV5 } from '@/componentes/v5/contratos/FilaContratoV5';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { useBorradorContrato } from '@/componentes/v5/nuevo-contrato/useBorradorContrato';
import { Segmento } from '@/componentes/v5/Segmento';
import { Titular } from '@/componentes/v5/Titular';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import {
  buscarContratos,
  conteosFiltros,
  FILTROS,
  filtroInicial,
  type FiltroContratos,
  filtrarContratos,
} from '@/contratos/lectura';
import { fuentes, v5 } from '@/tema';

const VACIO: Record<FiltroContratos, string> = {
  ACTIVOS: 'No hay contratos activos.',
  EN_MORA: 'No hay contratos en mora.',
  SIN_VINCULAR: 'No hay contratos sin vincular.',
  PROGRAMADOS: 'No hay contratos programados.',
  FINALIZADOS: 'No hay contratos finalizados.',
};

// Contratos v5 (RD5-6): «N contratos», «Nuevo», búsqueda, los grupos de siempre en una barra (Activos, Sin
// vincular, Programados, Finalizados; «En mora» solo si hay) y una fila por contrato, sin pedir el estado de
// cuenta de cada uno. «Ver cartera» del Panel llega con ?filtro=EN_MORA.
export default function ContratosArrendador() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = useContratos();
  const { data, isPending, isError, error, refetch } = consulta;
  // Solo para decir la dirección de cada unidad; sin ella la fila dice la unidad.
  const inmuebles = useInmuebles();
  // Un filtro que llega por la ruta manda sobre el elegido antes; luego se puede cambiar como siempre.
  const { filtro: filtroRuta } = useLocalSearchParams<{ filtro?: string }>();
  const deRuta = FILTROS.find((f) => f.valor === filtroRuta)?.valor;
  const [eleccion, setEleccion] = useState<{ filtro: FiltroContratos | null; ruta?: string }>(
    () => ({
      filtro: deRuta ?? null,
      ruta: filtroRuta,
    }),
  );
  const setFiltro = (nuevo: FiltroContratos) => setEleccion({ filtro: nuevo, ruta: filtroRuta });
  const [busqueda, setBusqueda] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);
  const { borrador } = useBorradorContrato();

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const nuevo = () => router.push('/contrato/nuevo');
  const abrir = (c: ContratoResumen) =>
    router.push({ pathname: '/contrato/[id]', params: { id: c.id } });
  const contratos = data ?? [];
  const encontrados = buscarContratos(contratos, busqueda);
  const conteos = conteosFiltros(encontrados);
  const filtro: FiltroContratos =
    deRuta && eleccion.ruta !== filtroRuta
      ? deRuta
      : (eleccion.filtro ?? filtroInicial(conteosFiltros(contratos)));
  const visibles = filtrarContratos(encontrados, filtro);
  const direccionDe = (unidadId: string) =>
    inmuebles.data?.find((i) => i.unidades?.some((u) => u.id === unidadId))?.direccion;
  const unidadDelBorrador = inmuebles.data
    ?.flatMap((i) => i.unidades ?? [])
    .find((u) => u.id === borrador?.datos.unidadId)?.nombre;
  const pestanas = FILTROS.filter(
    (f) => f.valor !== 'EN_MORA' || conteos.EN_MORA > 0 || filtro === 'EN_MORA',
  ).map((f) => ({
    clave: f.valor,
    etiqueta: `${f.etiqueta} · ${conteos[f.valor]}`,
    etiquetaAccesible: `${f.etiqueta}, ${conteos[f.valor]}`,
  }));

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
        <View style={estilos.textosTitulo}>
          {data ? (
            <Ceja>{`${contratos.length} ${contratos.length === 1 ? 'contrato' : 'contratos'}`}</Ceja>
          ) : null}
          <Titular tamano={40}>Contratos</Titular>
        </View>
        {contratos.length > 0 ? (
          <Boton testID="nuevo-contrato" titulo="Nuevo" onPress={nuevo} />
        ) : null}
      </View>

      {borrador ? (
        <FilaBorradorV5
          unidad={unidadDelBorrador}
          paso={borrador.paso + 1}
          onPress={() => router.push({ pathname: '/contrato/nuevo', params: { continuar: '1' } })}
        />
      ) : null}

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
      ) : contratos.length === 0 ? (
        <EstadoVacio
          style={estilos.bloque}
          titulo="Aún no tienes contratos"
          detalle="Crea el primero para arrendar una de tus unidades."
          accion={{ titulo: 'Nuevo contrato', onPress: nuevo }}
        />
      ) : (
        <>
          <TextInput
            accessibilityLabel="Buscar contrato"
            placeholder="Buscar por unidad o inquilino"
            placeholderTextColor={v5.colores.textoTer}
            value={busqueda}
            onChangeText={setBusqueda}
            autoCorrect={false}
            returnKeyType="search"
            style={estilos.busqueda}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={estilos.pestanas}
            contentContainerStyle={estilos.pestanasContenido}
          >
            <Segmento<FiltroContratos>
              accessibilityLabel="Grupo de contratos"
              style={estilos.segmento}
              opciones={pestanas}
              activa={filtro}
              onCambiar={setFiltro}
            />
          </ScrollView>
          {visibles.length === 0 ? (
            <Text style={estilos.vacio}>
              {busqueda.trim()
                ? `Ningún contrato coincide con «${busqueda.trim()}».`
                : VACIO[filtro]}
            </Text>
          ) : (
            <View testID={filtro === 'FINALIZADOS' ? 'seccion-cerrados' : 'lista-contratos'}>
              {visibles.map((c) => (
                <FilaContratoV5
                  key={c.id}
                  contrato={c}
                  direccion={direccionDe(c.unidad_id)}
                  onPress={() => abrir(c)}
                />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, flexGrow: 1 },
  titulo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 12,
  },
  textosTitulo: { flex: 1, minWidth: 0, gap: 4 },
  bloque: { marginTop: 20 },
  sinSenal: { marginTop: 14 },
  grupo: { gap: 8 },
  busqueda: {
    marginTop: 16,
    minHeight: v5.medidas.areaTactil,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.campoBorde,
    fontFamily: fuentes.media,
    fontSize: 15,
    color: v5.colores.tinta,
  },
  pestanas: { marginTop: 12, flexGrow: 0 },
  pestanasContenido: { flexGrow: 1 },
  segmento: { flexGrow: 1 },
  vacio: {
    marginTop: 24,
    fontFamily: fuentes.media,
    fontSize: 15,
    color: v5.colores.textoTer,
  },
});
