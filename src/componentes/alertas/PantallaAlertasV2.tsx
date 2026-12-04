import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Alerta, RolAlertas } from '../../api/alertas';
import { mensajeDeError } from '../../api/errores';
import { agruparPorDia, resumenGrupo, tiempoDeAlerta } from '../../alertas/agrupacion';
import { destinoDeAlerta } from '../../alertas/destino';
import { presentacionDeAlerta } from '../../alertas/presentacion';
import {
  useFeedAlertas,
  useMarcarAlertaLeida,
  useMarcarTodasLeidas,
} from '../../consultas/alertas';
import { useRefrescarAlEnfocar } from '../../consultas/enfoque';
import { v2 } from '../../tema';
import { Aviso } from '../Aviso';
import { ErrorConReintento } from '../inquilino/PortalInquilino';
import { EsqueletoV2 } from '../v2/EsqueletoV2';
import { EtiquetaGrupo } from '../v2/EtiquetaGrupo';
import { PestanasTexto } from '../v2/PestanasTexto';
import { TextoV2 } from '../v2/TextoV2';
import { Ventana, type EstadoVentana } from '../v2/Ventana';
import { VolverV2 } from '../v2/VolverV2';

type Filtro = 'sinLeer' | 'todas';

/** El glifo con que se dice el tono de la alerta: mora, atención, en revisión, aprobado o neutro. */
const GLIFO_TONO: Record<string, EstadoVentana> = {
  peligro: 'mora',
  advertencia: 'sinReportar',
  informacion: 'revision',
  exito: 'pagado',
  neutro: 'libre',
};

function FilaAlertaV2({
  alerta,
  tiempo,
  conDestino,
  onPress,
}: {
  alerta: Alerta;
  tiempo: string;
  conDestino: boolean;
  onPress?: () => void;
}) {
  const presentacion = presentacionDeAlerta(alerta.tipo);
  const contenido = (
    <>
      <Ventana estado={GLIFO_TONO[presentacion.tono] ?? 'libre'} tamano="lista" />
      <View style={estilos.textos}>
        <View style={estilos.encabezado}>
          <TextoV2
            variante="filaTitulo"
            numberOfLines={1}
            color={alerta.leida ? v2.colores.textoSec : v2.colores.tinta}
            style={estilos.titulo}
          >
            {presentacion.titulo}
          </TextoV2>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
            {tiempo}
          </TextoV2>
        </View>
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec}>
          {alerta.mensaje}
        </TextoV2>
      </View>
      {alerta.leida ? null : <View accessibilityLabel="Sin leer" style={estilos.punto} />}
      {conDestino ? (
        <TextoV2 variante="accionFila" accessibilityElementsHidden importantForAccessibility="no">
          →
        </TextoV2>
      ) : null}
    </>
  );
  if (!onPress) return <View style={estilos.fila}>{contenido}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={estilos.fila}>
      {contenido}
    </Pressable>
  );
}

/**
 * Alertas de un rol, rediseño v2 (RD2): título, «Marcar todas» y pestañas de texto «Sin leer · N» / «Todas»;
 * grupos por día de Bogotá como etiquetas de grupo y filas con el glifo del tono. Misma lógica que la
 * pantalla clásica: feed por cursor con «Cargar más», marcar leída sin bloquear y navegar al destino.
 */
export function PantallaAlertasV2({ rol }: { rol: RolAlertas }) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const feed = useFeedAlertas(rol);
  const marcarUna = useMarcarAlertaLeida(rol);
  const marcarTodas = useMarcarTodasLeidas(rol);
  const [refrescando, setRefrescando] = useState(false);
  const [eleccion, setEleccion] = useState<Filtro | null>(null);
  useRefrescarAlEnfocar(feed);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await feed.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  function abrir(alerta: Alerta, destino: ReturnType<typeof destinoDeAlerta>) {
    if (!alerta.leida) marcarUna.mutate(alerta.id);
    if (destino) router.push(destino);
  }

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/panel');
  }

  const alertas = feed.data?.pages.flatMap((pagina) => pagina.items) ?? [];
  const noLeidas = feed.data?.pages[0]?.no_leidas ?? 0;
  const filtro: Filtro = eleccion ?? (noLeidas > 0 ? 'sinLeer' : 'todas');
  const visibles = filtro === 'sinLeer' ? alertas.filter((a) => !a.leida) : alertas;
  const grupos = agruparPorDia(visibles);
  const apagado = noLeidas === 0 || marcarTodas.isPending;

  let cuerpo;
  if (feed.data === undefined) {
    cuerpo = feed.isPending ? (
      <EsqueletoV2 filas={4} />
    ) : (
      <ErrorConReintento error={feed.error} onReintentar={() => void feed.refetch()} />
    );
  } else if (alertas.length === 0 && !feed.hasNextPage) {
    cuerpo = (
      <View style={estilos.vacio}>
        <TextoV2 variante="tituloFila">No tienes alertas</TextoV2>
        <TextoV2 variante="cuerpo" color={v2.colores.textoSec}>
          Aquí verás los avisos de tus pagos, contratos y solicitudes.
        </TextoV2>
      </View>
    );
  } else {
    cuerpo = (
      <>
        <PestanasTexto
          pestanas={[
            {
              clave: 'sinLeer',
              etiqueta: `Sin leer · ${noLeidas}`,
              etiquetaAccesible: `Sin leer · ${noLeidas}`,
            },
            { clave: 'todas', etiqueta: 'Todas', etiquetaAccesible: 'Todas' },
          ]}
          activa={filtro}
          onCambio={(clave) => setEleccion(clave as Filtro)}
        />
        {marcarTodas.isError ? <Aviso mensaje={mensajeDeError(marcarTodas.error)} /> : null}
        {visibles.length === 0 ? (
          <View style={estilos.vacio}>
            <TextoV2 variante="tituloFila">Estás al día</TextoV2>
            <TextoV2 variante="cuerpo" color={v2.colores.textoSec}>
              No tienes alertas sin leer.
            </TextoV2>
          </View>
        ) : (
          grupos.map((grupo) => (
            <View key={grupo.clave} style={estilos.grupo}>
              <EtiquetaGrupo testID="grupo-alertas" accessibilityLabel={resumenGrupo(grupo)}>
                {grupo.titulo}
              </EtiquetaGrupo>
              {grupo.alertas.map((alerta) => {
                const destino = destinoDeAlerta(alerta.recurso, rol);
                const accionable = destino !== null || !alerta.leida;
                return (
                  <FilaAlertaV2
                    key={alerta.id}
                    alerta={alerta}
                    tiempo={tiempoDeAlerta(alerta.creado_en, grupo.clave)}
                    conDestino={destino !== null}
                    onPress={accionable ? () => abrir(alerta, destino) : undefined}
                  />
                );
              })}
            </View>
          ))
        )}
        {feed.isFetchNextPageError ? <Aviso mensaje={mensajeDeError(feed.error)} /> : null}
        {feed.hasNextPage ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: feed.isFetchingNextPage, busy: feed.isFetchingNextPage }}
            disabled={feed.isFetchingNextPage}
            onPress={() => void feed.fetchNextPage()}
            hitSlop={6}
            style={estilos.cargarMas}
          >
            <TextoV2 variante="enlace" style={estilos.subrayado}>
              {feed.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
            </TextoV2>
          </Pressable>
        ) : null}
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.nota}>
          Las alertas leídas se ocultan a los 7 días.
        </TextoV2>
      </>
    );
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 8, paddingBottom: bottom + 32 }]}
    >
      <VolverV2 titulo="Panel" onPress={volver} />
      <View style={estilos.titulos}>
        <TextoV2 variante="tituloPantalla" accessibilityRole="header">
          Alertas
        </TextoV2>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: apagado, busy: marcarTodas.isPending }}
          disabled={apagado}
          onPress={() => marcarTodas.mutate()}
          hitSlop={6}
          style={[estilos.marcar, apagado && estilos.apagado]}
        >
          <TextoV2 variante="enlace">{marcarTodas.isPending ? 'Marcando…' : 'Marcar todas'}</TextoV2>
        </Pressable>
      </View>
      {cuerpo}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, gap: 14 },
  titulos: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  marcar: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  apagado: { opacity: 0.45 },
  grupo: { gap: 2 },
  fila: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  encabezado: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  titulo: { flex: 1 },
  punto: { width: 8, height: 8, borderRadius: 4, marginTop: 5, backgroundColor: v2.colores.tinta },
  cargarMas: {
    minHeight: v2.medidas.areaTactilMinima,
    alignSelf: 'center',
    justifyContent: 'center',
  },
  subrayado: { textDecorationLine: 'underline' },
  vacio: { gap: 6, paddingTop: 10 },
  nota: { textAlign: 'center', marginTop: 8 },
});
