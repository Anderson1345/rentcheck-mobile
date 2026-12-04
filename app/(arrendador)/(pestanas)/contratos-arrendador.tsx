import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ContratoResumen } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { FilaContrato } from '@/componentes/contratos/FilaContrato';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { PestanasTexto } from '@/componentes/v2/PestanasTexto';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import {
  buscarContratos,
  conteosFiltros,
  esActivo,
  FILTROS,
  filtroInicial,
  type FiltroContratos,
  filtrarContratos,
} from '@/contratos/lectura';
import { fuentes, v2 } from '@/tema';
import { hoyBogota } from '@/utilidades/fechas';

const VACIO: Record<FiltroContratos, string> = {
  ACTIVOS: 'No hay contratos activos.',
  EN_MORA: 'No hay contratos en mora.',
  SIN_VINCULAR: 'No hay contratos sin vincular.',
  PROGRAMADOS: 'No hay contratos programados.',
  FINALIZADOS: 'No hay contratos finalizados.',
};

// Contratos v2 (RD3-2): título con «+ Nuevo», resumen, búsqueda de una línea, pestañas de texto por grupo
// (Activos, Sin vincular, Programados, Finalizados; «En mora» solo si hay) y una fila por contrato con su
// barra de avance. «Ver cartera» del Panel llega con ?filtro=EN_MORA.
export default function ContratosArrendador() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = useContratos();
  const { data, isPending, isError, error, refetch } = consulta;
  // Un filtro que llega por la ruta manda sobre el elegido antes; luego se puede cambiar como siempre.
  const { filtro: filtroRuta } = useLocalSearchParams<{ filtro?: string }>();
  const deRuta = FILTROS.find((f) => f.valor === filtroRuta)?.valor;
  const [eleccion, setEleccion] = useState<{ filtro: FiltroContratos | null; ruta?: string }>(() => ({
    filtro: deRuta ?? null,
    ruta: filtroRuta,
  }));
  const setFiltro = (nuevo: FiltroContratos) => setEleccion({ filtro: nuevo, ruta: filtroRuta });
  const [busqueda, setBusqueda] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  const hoy = useMemo(() => hoyBogota(), []);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refetch();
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
  const activos = contratos.filter(esActivo).length;
  const pestanas = FILTROS.filter((f) => f.valor !== 'EN_MORA' || conteos.EN_MORA > 0 || filtro === 'EN_MORA').map(
    (f) => ({
      clave: f.valor,
      etiqueta: `${f.etiqueta} · ${conteos[f.valor]}`,
      etiquetaAccesible: `${f.etiqueta}, ${conteos[f.valor]}`,
    }),
  );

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
          Contratos
        </TextoV2>
        {contratos.length > 0 ? (
          <Pressable
            testID="nuevo-contrato"
            accessibilityRole="button"
            accessibilityLabel="Nuevo"
            onPress={nuevo}
            style={estilos.nuevo}
          >
            <TextoV2 variante="enlace" style={estilos.textoNuevo}>
              + Nuevo
            </TextoV2>
          </Pressable>
        ) : null}
      </View>
      {data ? (
        <TextoV2 variante="cuerpoMedio" color={v2.colores.textoSec} cifras>
          {`${contratos.length} ${contratos.length === 1 ? 'contrato' : 'contratos'} · ${activos} ${activos === 1 ? 'activo' : 'activos'}`}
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
      ) : contratos.length === 0 ? (
        <View style={estilos.bloque}>
          <EstadoMensaje
            titulo="Aún no tienes contratos"
            mensaje="Crea el primero para arrendar una de tus unidades."
          >
            <AccionPrincipal titulo="Nuevo contrato" onPress={nuevo} />
          </EstadoMensaje>
        </View>
      ) : (
        <>
          <TextInput
            accessibilityLabel="Buscar contrato"
            placeholder="Buscar por unidad o inquilino"
            placeholderTextColor={v2.colores.textoTer}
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
            <PestanasTexto
              activa={filtro}
              onCambio={(clave) => setFiltro(clave as FiltroContratos)}
              pestanas={pestanas}
            />
          </ScrollView>
          {visibles.length === 0 ? (
            <TextoV2 variante="cuerpo" color={v2.colores.textoTer} style={estilos.vacio}>
              {busqueda.trim() ? `Ningún contrato coincide con «${busqueda.trim()}».` : VACIO[filtro]}
            </TextoV2>
          ) : (
            <View testID={filtro === 'FINALIZADOS' ? 'seccion-cerrados' : 'lista-contratos'}>
              {visibles.map((c) => (
                <FilaContrato key={c.id} contrato={c} hoy={hoy} onPress={() => abrir(c)} />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, flexGrow: 1 },
  titulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  textoTitulo: { fontSize: 34, letterSpacing: -1.3 },
  nuevo: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  textoNuevo: { fontSize: 15 },
  bloque: { marginTop: 20 },
  grupo: { gap: 8 },
  busqueda: {
    marginTop: 16,
    minHeight: 44,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.lineaFuerte,
    fontFamily: fuentes.media,
    fontSize: 15,
    color: v2.colores.tinta,
  },
  pestanas: { marginTop: 8, flexGrow: 0 },
  pestanasContenido: { flexGrow: 1 },
  vacio: { marginTop: 24 },
});
