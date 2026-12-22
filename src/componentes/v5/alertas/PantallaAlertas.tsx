import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { Alerta, RolAlertas } from '@/api/alertas';
import { mensajeDeError } from '@/api/errores';
import { agruparPorDia, resumenGrupo, tiempoDeAlerta } from '@/alertas/agrupacion';
import { destinoDeAlerta } from '@/alertas/destino';
import { presentacionDeAlerta } from '@/alertas/presentacion';
import { Aviso } from '@/componentes/Aviso';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { type EstadoVentana, Ventana } from '@/componentes/v2/Ventana';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { Segmento } from '@/componentes/v5/Segmento';
import { useFeedAlertas, useMarcarAlertaLeida, useMarcarTodasLeidas } from '@/consultas/alertas';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { fuentes, v2, v5 } from '@/tema';

type Filtro = 'sinLeer' | 'todas';

/** La ventana con que se dice el tono de la alerta: mora, atención, en revisión, aprobado o neutro. */
const VENTANA_DEL_TONO: Record<string, EstadoVentana> = {
  peligro: 'mora',
  advertencia: 'sinReportar',
  informacion: 'revision',
  exito: 'pagado',
  neutro: 'libre',
};

function FilaAlerta({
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
      <Ventana estado={VENTANA_DEL_TONO[presentacion.tono] ?? 'libre'} tamano="resumen" />
      <View style={estilos.textos}>
        <View style={estilos.encabezado}>
          <Text style={[estilos.titulo, alerta.leida && estilos.tituloLeida]}>
            {presentacion.titulo}
          </Text>
          <Text style={estilos.tiempo}>{tiempo}</Text>
        </View>
        <Text style={estilos.mensaje}>{alerta.mensaje}</Text>
        {alerta.leida ? null : (
          // La palabra dice lo mismo que el color: la fila sin leer se distingue sin verlo.
          <Text accessibilityLabel="Sin leer" style={estilos.nueva}>
            Nueva
          </Text>
        )}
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
 * Alertas de un rol (v5), la misma pieza para los dos. Feed por cursor con «Cargar más», filtro «Sin leer ·
 * N» / «Todas» (N es el total del servidor; el filtro solo ordena las páginas cargadas) y grupos por día
 * de Bogotá. Abre en «Sin leer» si hay alguna. Tocar una alerta la marca leída sin esperar ni bloquear (si
 * la marca falla, se navega igual) y lleva a su destino; una informativa solo se marca leída. El servidor
 * decide qué alertas son del usuario y oculta las leídas a los 7 días (D-13).
 */
export function PantallaAlertas({ rol }: { rol: RolAlertas }) {
  const router = useRouter();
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

  let cuerpo;
  if (feed.data === undefined) {
    cuerpo = feed.isPending ? (
      <EsqueletoCarga filas={4} />
    ) : (
      <ErrorConReintento error={feed.error} onReintentar={() => void feed.refetch()} />
    );
  } else if (alertas.length === 0 && !feed.hasNextPage) {
    cuerpo = (
      <EstadoVacio
        titulo="No tienes alertas"
        detalle="Aquí verás los avisos de tus pagos, contratos y solicitudes."
      />
    );
  } else {
    cuerpo = (
      <>
        <Segmento
          accessibilityLabel="Ver alertas"
          opciones={[
            { clave: 'sinLeer', etiqueta: `Sin leer · ${noLeidas}` },
            { clave: 'todas', etiqueta: 'Todas' },
          ]}
          activa={filtro}
          onCambiar={setEleccion}
        />
        {marcarTodas.isError ? <Aviso mensaje={mensajeDeError(marcarTodas.error)} /> : null}
        {visibles.length === 0 ? (
          <EstadoVacio titulo="Estás al día" detalle="No tienes alertas sin leer." />
        ) : (
          agruparPorDia(visibles).map((grupo) => (
            <View key={grupo.clave}>
              <Ceja
                testID="grupo-alertas"
                accessibilityRole="header"
                accessibilityLabel={resumenGrupo(grupo)}
                style={estilos.dia}
              >
                {grupo.titulo}
              </Ceja>
              {grupo.alertas.map((alerta) => {
                const destino = destinoDeAlerta(alerta.recurso, rol);
                const accionable = destino !== null || !alerta.leida;
                return (
                  <FilaAlerta
                    key={alerta.id}
                    alerta={alerta}
                    tiempo={tiempoDeAlerta(alerta.creado_en, grupo.clave)}
                    onPress={accionable ? () => abrir(alerta, destino) : undefined}
                  />
                );
              })}
            </View>
          ))
        )}
        {feed.isFetchNextPageError ? <Aviso mensaje={mensajeDeError(feed.error)} /> : null}
        {feed.hasNextPage ? (
          <Boton
            titulo="Cargar más"
            tituloCargando="Cargando…"
            variante="linea"
            cargando={feed.isFetchingNextPage}
            onPress={() => void feed.fetchNextPage()}
          />
        ) : null}
        <Text style={estilos.nota}>Las alertas leídas se ocultan a los 7 días.</Text>
      </>
    );
  }

  return (
    <PantallaV5
      titulo="Alertas"
      respaldo={rol === 'arrendador' ? '/panel' : '/mi-panel'}
      accion={
        <BotonTexto
          titulo={marcarTodas.isPending ? 'Marcando…' : 'Marcar todas'}
          deshabilitado={noLeidas === 0 || marcarTodas.isPending}
          onPress={() => marcarTodas.mutate()}
        />
      }
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
    >
      {cuerpo}
    </PantallaV5>
  );
}

const estilos = StyleSheet.create({
  dia: { paddingBottom: 8 },
  fila: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  encabezado: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: 10,
  },
  titulo: {
    flexShrink: 1,
    fontFamily: fuentes.extranegrita,
    fontSize: 16,
    color: v5.colores.tinta,
  },
  tituloLeida: { fontFamily: fuentes.seminegrita, color: v5.colores.texto },
  tiempo: { fontFamily: v2.fuentes.mono, fontSize: 13, color: v5.colores.textoTer },
  mensaje: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  nueva: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
    fontFamily: fuentes.extranegrita,
    fontSize: 12,
    color: v5.colores.tinta,
    backgroundColor: v5.colores.ambar,
  },
  nota: {
    fontFamily: fuentes.media,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: v5.colores.texto,
  },
});
