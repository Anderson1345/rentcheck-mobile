import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Alerta, RolAlertas } from '@/api/alertas';
import { esFallaDeConexion } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';
import { agruparPorDia, resumenGrupo, tiempoDeAlerta } from '@/alertas/agrupacion';
import { destinoDeAlerta } from '@/alertas/destino';
import { presentacionDeAlerta } from '@/alertas/presentacion';
import { Aviso } from '@/componentes/Aviso';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Pildora } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Dibujo } from '@/componentes/v6/Dibujo';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { useFeedAlertas, useMarcarAlertaLeida, useMarcarTodasLeidas } from '@/consultas/alertas';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { tipografiaV6, v6 } from '@/tema';

/** Menos de estos sin leer, habiendo más, y se trae lo que sigue. */
const SIN_LEER_A_LA_VISTA = 10;

type Filtro = 'sinLeer' | 'todas';

const c = v6.colores;

function FilaAviso({
  alerta,
  tiempo,
  onPress,
}: {
  alerta: Alerta;
  tiempo: string;
  onPress?: () => void;
}) {
  const presentacion = presentacionDeAlerta(alerta.tipo);
  const contenido = (
    <>
      <Dibujo nombre={presentacion.dibujo} />
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{presentacion.titulo}</Text>
        <Apoyo>{alerta.mensaje}</Apoyo>
        <View style={estilos.linea}>
          {alerta.leida ? null : (
            // La palabra dice lo mismo que el color: la fila sin leer se distingue sin verlo.
            <Text accessibilityLabel="Sin leer" style={estilos.nuevo}>
              Nuevo
            </Text>
          )}
          <Text style={estilos.tiempo}>{tiempo}</Text>
        </View>
      </View>
    </>
  );
  if (!onPress) return <View style={estilos.fila}>{contenido}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      {contenido}
    </Pressable>
  );
}

/**
 * Avisos de un rol (v6, pantalla 11), la misma pieza para los dos. Feed por cursor con «Cargar más», filtro
 * «Sin leer · N» / «Todos» (N es el total del servidor; el filtro solo ordena las páginas cargadas) y grupos por
 * día de Bogotá. Abre en «Sin leer» si hay alguno. Tocar un aviso lo marca leído sin esperar ni bloquear (si la
 * marca falla, se navega igual) y lleva a su destino; uno informativo solo se marca leído. El servidor decide
 * qué avisos son del usuario y oculta los leídos a los 7 días (D-13).
 */
export function PantallaAlertas({ rol }: { rol: RolAlertas }) {
  const router = useRouter();
  const volver = useVolver(rol === 'arrendador' ? '/panel' : '/mi-panel');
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

  const alertas = feed.data?.pages.flatMap((pagina) => pagina.items) ?? [];
  // `no_leidas` es el total del usuario; la primera página es la que más recién se pidió.
  const noLeidas = feed.data?.pages[0]?.no_leidas ?? 0;
  const filtro: Filtro = eleccion ?? (noLeidas > 0 ? 'sinLeer' : 'todas');
  const visibles = filtro === 'sinLeer' ? alertas.filter((a) => !a.leida) : alertas;

  // Los que faltan por leer pueden ser de antes de lo que ya se cargó: se traen hasta tener una pantalla de ellos, en vez de
  // decir que está al día o de mostrar uno solo.
  const { fetchNextPage, isFetchNextPageError } = feed;
  const siguenMasAtras =
    filtro === 'sinLeer' &&
    visibles.length < Math.min(noLeidas, alertas.length > SIN_LEER_A_LA_VISTA ? SIN_LEER_A_LA_VISTA : 1) &&
    feed.hasNextPage &&
    !isFetchNextPageError;
  const traer = siguenMasAtras && !feed.isFetching;
  useEffect(() => {
    if (traer) void fetchNextPage();
  }, [traer, fetchNextPage]);

  let cuerpo;
  if (feed.data === undefined) {
    cuerpo = feed.isPending ? (
      <Esqueleto filas={4} />
    ) : (
      <ErrorConReintento que="tus avisos" error={feed.error} onReintentar={() => void feed.refetch()} />
    );
  } else if (alertas.length === 0 && !feed.hasNextPage) {
    cuerpo = (
      <EstadoVacio
        dibujo="campana"
        titulo="No tienes avisos"
        detalle="Aquí verás lo que pase con tus pagos, contratos y arreglos."
      />
    );
  } else {
    cuerpo = (
      <>
        <BarraOpciones<Filtro>
          accessibilityLabel="Ver avisos"
          opciones={[
            { clave: 'sinLeer', etiqueta: `Sin leer · ${noLeidas}` },
            { clave: 'todas', etiqueta: 'Todos' },
          ]}
          activa={filtro}
          onCambiar={setEleccion}
        />
        {marcarTodas.isError ? <Aviso mensaje={mensajeDeError(marcarTodas.error)} /> : null}
        {visibles.length === 0 && noLeidas > 0 && feed.hasNextPage ? null : visibles.length === 0 ? (
          <EstadoVacio
            dibujo="medalla"
            titulo="Estás al día"
            detalle="No tienes avisos sin leer."
          />
        ) : (
          agruparPorDia(visibles).map((grupo) => (
            <Grupo key={grupo.clave}>
              <Seccion testID="grupo-alertas" accessibilityLabel={resumenGrupo(grupo)}>
                {grupo.titulo}
              </Seccion>
              {grupo.alertas.map((alerta) => {
                const destino = destinoDeAlerta(alerta.recurso, rol, alerta.tipo, alerta.factura_id);
                const accionable = destino !== null || !alerta.leida;
                return (
                  <FilaAviso
                    key={alerta.id}
                    alerta={alerta}
                    tiempo={tiempoDeAlerta(alerta.creado_en, grupo.clave)}
                    onPress={accionable ? () => abrir(alerta, destino) : undefined}
                  />
                );
              })}
            </Grupo>
          ))
        )}
        {siguenMasAtras ? <Esqueleto filas={3} /> : null}
        {feed.isFetchNextPageError && !esFallaDeConexion(feed.error) ? <Aviso mensaje={mensajeDeError(feed.error)} /> : null}
        {feed.hasNextPage && !siguenMasAtras ? (
          <Boton
            titulo="Cargar más"
            tituloCargando="Cargando…"
            variante="secundario"
            icono="mas"
            cargando={feed.isFetchingNextPage}
            onPress={() => void feed.fetchNextPage()}
          />
        ) : null}
        <Apoyo>Los avisos leídos se ocultan a los 7 días.</Apoyo>
      </>
    );
  }

  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Avisos"
          bajada={
            feed.data !== undefined && alertas.length > 0
              ? noLeidas > 0
                ? `Tienes ${noLeidas} sin leer`
                : 'Ya los leíste todos'
              : undefined
          }
          onVolver={volver}
          derecha={
            <Pildora
              titulo={marcarTodas.isPending ? 'Marcando…' : 'Marcar leídos'}
              deshabilitado={noLeidas === 0 || marcarTodas.isPending}
              onPress={() => marcarTodas.mutate()}
            />
          }
        />
      }
    >
      {cuerpo}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: v6.medidas.fila,
    paddingVertical: 6,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { ...tipografiaV6.fila, color: c.tinta },
  linea: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 2 },
  nuevo: {
    ...tipografiaV6.chica,
    fontFamily: tipografiaV6.etiqueta.fontFamily,
    overflow: 'hidden',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 1,
    backgroundColor: c.ambarSuave,
    color: c.tinta,
  },
  tiempo: { ...tipografiaV6.chica, color: c.apoyo },
});
