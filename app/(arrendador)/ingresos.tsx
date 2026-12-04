import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PanelArrendador } from '@/api/panel';
import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Fila } from '@/componentes/v2/Fila';
import { GraficaBarrasPeriodo } from '@/componentes/v2/GraficaBarrasPeriodo';
import { PestanasTexto } from '@/componentes/v2/PestanasTexto';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { VolverV2 } from '@/componentes/v2/VolverV2';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import { destinoCartera } from '@/panel/destinos';
import {
  barrasDeIngresos,
  PERIODOS_INGRESOS,
  type PeriodoIngresos,
  serieDeIngresos,
  tituloDelMes,
  ventanaDeIngresos,
} from '@/panel/ingresos';
import {
  agruparPorInmueble,
  ETIQUETA_ESTADO_UNIDAD,
  escalarBarras,
  nombreDelMes,
  textoDias,
  textoMora,
  textoOcupadas,
  textoVariacion,
  ventanaDeUnidad,
} from '@/panel/presentacion';
import { fuentes, v2 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaAbreviada } from '@/utilidades/fechas';

/** Inmuebles que se ven antes de «Ver todos». */
const INMUEBLES_VISIBLES = 5;

// Ingresos y cartera (RD2): la gráfica de ingresos por mes (3, 6 o 12 meses; tocar una barra muestra el
// mes), lo que va del año, los ingresos por inmueble, la cartera en mora y la ocupación por unidad. Todo
// sale del Panel que ya entrega el servidor (misma consulta y misma caché que el Panel): lo que el diseño
// dibuja y el servidor no entrega (mora por antigüedad, ocupación mes a mes) no se muestra.
export default function IngresosYCartera() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const consulta = usePanelArrendador();
  const { data: panel } = consulta;
  const [periodo, setPeriodo] = useState<PeriodoIngresos>(6);
  const [elegido, setElegido] = useState<string | null>(null);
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

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/panel' as Href);
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 8, paddingBottom: bottom + 32 }]}
    >
      <VolverV2 titulo="Panel" onPress={volver} />
      <TextoV2 variante="tituloPantalla" accessibilityRole="header" style={estilos.titulo}>
        Ingresos y cartera
      </TextoV2>
      {panel === undefined ? (
        consulta.isPending ? (
          <View style={estilos.cargando}>
            <EsqueletoV2 filas={4} />
          </View>
        ) : (
          <View style={estilos.cargando}>
            <ErrorConReintento
              error={consulta.error}
              onReintentar={() => void consulta.refetch()}
            />
          </View>
        )
      ) : (
        <>
          <View style={estilos.pestanas}>
            <PestanasTexto
              pestanas={PERIODOS_INGRESOS.map((n) => ({ clave: String(n), etiqueta: `${n} meses` }))}
              activa={String(periodo)}
              onCambio={(clave) => {
                setPeriodo(Number(clave) as PeriodoIngresos);
                setElegido(null);
              }}
            />
          </View>
          <Ingresos panel={panel} periodo={periodo} elegido={elegido} onElegir={setElegido} />
          <Anio panel={panel} />
          <PorInmueble porInmueble={panel.por_inmueble} />
          <Cartera panel={panel} />
          <Ocupacion ocupacion={panel.ocupacion} />
        </>
      )}
    </ScrollView>
  );
}

/** La gráfica del período elegido y el detalle del mes seleccionado (por defecto, el mes en curso). */
function Ingresos({
  panel,
  periodo,
  elegido,
  onElegir,
}: {
  panel: PanelArrendador;
  periodo: PeriodoIngresos;
  elegido: string | null;
  onElegir: (clave: string) => void;
}) {
  const ventana = ventanaDeIngresos(serieDeIngresos(panel), periodo);
  const barras = barrasDeIngresos(ventana, panel.recaudo);
  const seleccionado = ventana.find((m) => m.mes === elegido) ?? ventana[ventana.length - 1];
  const { recaudo } = panel;
  const conRecaudo = seleccionado?.enCurso === true && recaudo.esperado_centavos > 0;
  const anioAnterior = seleccionado ? Number(seleccionado.mes.slice(0, 4)) - 1 : 0;

  if (!seleccionado) {
    return (
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.vacio}>
        Aún no hay ingresos para mostrar.
      </TextoV2>
    );
  }
  return (
    <View testID="ingresos-mes">
      <View style={estilos.grafica}>
        <GraficaBarrasPeriodo
          barras={barras}
          seleccionada={seleccionado.mes}
          onSeleccionar={onElegir}
          notaDerecha={`Corte ${formatearFechaAbreviada(panel.calculado_para)}`}
        />
      </View>
      <View testID="detalle-mes" style={estilos.detalle}>
        <EtiquetaGrupo>{tituloDelMes(seleccionado)}</EtiquetaGrupo>
        <TextoV2 variante="cuerpo" style={estilos.frase}>
          <TextoV2 variante="tituloFila" cifras style={estilos.cifraFrase}>
            {centavosAPesosTexto(seleccionado.ingresosCentavos)}
          </TextoV2>
          {' aprobados.'}
        </TextoV2>
        {conRecaudo ? (
          <>
            <Linea etiqueta="En revisión" valor={centavosAPesosTexto(recaudo.en_revision_centavos)} />
            <Linea etiqueta="Sin reportar" valor={centavosAPesosTexto(recaudo.sin_reportar_centavos)} />
            <Linea etiqueta="Esperado del mes" valor={centavosAPesosTexto(recaudo.esperado_centavos)} />
          </>
        ) : null}
        {seleccionado.anteriorCentavos !== null ? (
          <Linea
            etiqueta={`${nombreDelMes(seleccionado.mes).replace(/^./, (c) => c.toUpperCase())} de ${anioAnterior}`}
            valor={centavosAPesosTexto(seleccionado.anteriorCentavos)}
          />
        ) : null}
      </View>
    </View>
  );
}

function Linea({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.linea}>
      <TextoV2 variante="cuerpoMedio">{etiqueta}</TextoV2>
      <TextoV2 variante="accionFila" cifras>
        {valor}
      </TextoV2>
    </View>
  );
}

/** Lo que va del año frente al mismo tramo del año anterior (los totales y la variación son del servidor). */
function Anio({ panel }: { panel: PanelArrendador }) {
  const { anio } = panel;
  const variacion = textoVariacion(anio.variacion_porcentual);
  const sinIngresos =
    anio.total_actual_centavos === 0 && anio.meses.every((m) => m.actual_centavos === 0);
  return (
    <View testID="como-va-el-anio" style={estilos.seccion}>
      <TextoV2 variante="tituloFila" accessibilityRole="header" style={estilos.subtitulo}>
        Lo que va del año
      </TextoV2>
      <EtiquetaGrupo style={estilos.nota}>{`Enero al corte · ${anio.anio}`}</EtiquetaGrupo>
      {sinIngresos ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.vacio}>
          Aún no hay ingresos este año
        </TextoV2>
      ) : (
        <View style={estilos.lineas}>
          <Linea etiqueta={`Ingresos ${anio.anio}`} valor={centavosAPesosTexto(anio.total_actual_centavos)} />
          <Linea
            etiqueta={`Mismo tramo de ${anio.anio - 1}`}
            valor={centavosAPesosTexto(anio.total_anterior_centavos)}
          />
          {variacion ? (
            <Linea
              etiqueta={`${variacion.sube ? '↑' : '↓'} Frente a ${anio.anio - 1}`}
              valor={variacion.texto}
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

function PorInmueble({ porInmueble }: { porInmueble: PanelArrendador['por_inmueble'] }) {
  const [todos, setTodos] = useState(false);
  if (porInmueble.length === 0) return null;
  const fracciones = escalarBarras(porInmueble.map((i) => i.ingresos_anio_centavos));
  const visibles = todos ? porInmueble : porInmueble.slice(0, INMUEBLES_VISIBLES);
  return (
    <View testID="por-inmueble" style={estilos.seccion}>
      <TextoV2 variante="tituloFila" accessibilityRole="header" style={estilos.subtitulo}>
        Por inmueble
      </TextoV2>
      <EtiquetaGrupo style={estilos.nota}>Ingresos del año</EtiquetaGrupo>
      {visibles.map((inmueble, indice) => (
        <View key={inmueble.inmueble_id} testID="fila-inmueble" style={estilos.filaInmueble}>
          <View style={estilos.textosInmueble}>
            <TextoV2 variante="cuerpoMedio" numberOfLines={1} style={estilos.direccion}>
              {inmueble.direccion}
            </TextoV2>
            <TextoV2 variante="accionFila" cifras>
              {centavosAPesosTexto(inmueble.ingresos_anio_centavos)}
            </TextoV2>
          </View>
          <View style={estilos.pista}>
            <View
              testID="barra-inmueble"
              style={[estilos.relleno, { width: `${Math.round(fracciones[indice] * 100)}%` }]}
            />
          </View>
        </View>
      ))}
      {!todos && porInmueble.length > INMUEBLES_VISIBLES ? (
        <AccionTexto titulo="Ver todos" variante="subrayado" onPress={() => setTodos(true)} />
      ) : null}
    </View>
  );
}

/** La cartera en mora al día de hoy, del servidor: total, contratos y períodos, y quién debe. */
function Cartera({ panel }: { panel: PanelArrendador }) {
  const router = useRouter();
  const { mora, morosos } = panel;
  const hayMora = mora.contratos > 0 || mora.total_centavos > 0;
  return (
    <View testID="cartera" style={estilos.seccion}>
      <TextoV2 variante="tituloFila" accessibilityRole="header" style={estilos.subtitulo}>
        Cartera en mora
      </TextoV2>
      {hayMora ? (
        <>
          <EtiquetaGrupo style={estilos.nota}>{textoMora(mora)}</EtiquetaGrupo>
          <TextoV2 variante="tituloFila" cifras color={v2.colores.ladrilloTexto} style={estilos.totalMora}>
            {centavosAPesosTexto(mora.total_centavos)}
          </TextoV2>
          {morosos.map((m) => (
            <Fila
              key={m.contrato_id}
              estado="mora"
              titulo={m.inquilino?.nombre ?? 'Sin nombre'}
              subtitulo={`${m.unidad.nombre} · ${m.inmueble.direccion} · ${textoDias(m.dias_mora)}`}
              derecha={centavosAPesosTexto(m.monto_centavos)}
              cifrasDerecha
              onPress={() =>
                router.push({ pathname: '/contrato/[id]', params: { id: m.contrato_id } })
              }
            />
          ))}
          {mora.contratos > morosos.length ? (
            <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.nota}>
              {`Se muestran ${morosos.length} de ${mora.contratos} contratos, los de más deuda.`}
            </TextoV2>
          ) : null}
          <AccionTexto
            titulo="Ver contratos en mora"
            accessibilityLabel="Ver cartera"
            onPress={() => router.push(destinoCartera())}
          />
        </>
      ) : (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.vacio}>
          Nadie te debe
        </TextoV2>
      )}
    </View>
  );
}

/** Cada unidad con su ventana (encendida al día, de ladrillo en mora, apagada libre o programada). */
function Ocupacion({ ocupacion }: { ocupacion: PanelArrendador['ocupacion'] }) {
  const grupos = agruparPorInmueble(ocupacion.unidades_detalle);
  const conTitulos = grupos.length > 1;
  return (
    <View testID="ocupacion-unidades" style={estilos.seccion}>
      <TextoV2 variante="tituloFila" accessibilityRole="header" style={estilos.subtitulo}>
        Ocupación
      </TextoV2>
      {ocupacion.unidades === 0 ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.vacio}>
          Aún no tienes unidades
        </TextoV2>
      ) : (
        <>
          <EtiquetaGrupo style={estilos.nota}>
            {`${ocupacion.ocupadas} de ${ocupacion.unidades} ${textoOcupadas(ocupacion.porcentaje)}`}
          </EtiquetaGrupo>
          {grupos.map((grupo) => (
            <View key={grupo.inmuebleId} testID="grupo-ocupacion" style={estilos.grupo}>
              {conTitulos ? (
                <TextoV2 variante="accionFila" numberOfLines={1}>
                  {grupo.direccion}
                </TextoV2>
              ) : null}
              <View style={estilos.unidades}>
                {grupo.unidades.map((u) => (
                  <View
                    key={u.unidad_id}
                    testID="ventana-unidad"
                    accessible
                    accessibilityLabel={`${u.nombre}: ${ETIQUETA_ESTADO_UNIDAD[u.estado]}`}
                    style={estilos.unidad}
                  >
                    <Ventana estado={ventanaDeUnidad(u.estado)} />
                    <View style={estilos.textosUnidad}>
                      <TextoV2 variante="cuerpoMedio" numberOfLines={1}>
                        {u.nombre}
                      </TextoV2>
                      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.estadoUnidad}>
                        {ETIQUETA_ESTADO_UNIDAD[u.estado]}
                      </TextoV2>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ))}
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.nota}>
            Encendida: al día. De ladrillo: en mora. Apagada: libre o programada.
          </TextoV2>
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22 },
  titulo: { marginTop: 2 },
  cargando: { marginTop: 20 },
  pestanas: { marginTop: 14 },
  grafica: { marginTop: 18 },
  detalle: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: v2.medidas.lineaGruesa,
    borderTopColor: v2.colores.tinta,
  },
  frase: { marginTop: 6 },
  cifraFrase: { fontSize: 24, lineHeight: 30 },
  linea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  lineas: { marginTop: 4 },
  seccion: { marginTop: 28 },
  subtitulo: { fontSize: 21, letterSpacing: -0.4 },
  nota: { marginTop: 4 },
  vacio: { marginTop: 8 },
  totalMora: { fontSize: 28, lineHeight: 34, marginTop: 8 },
  filaInmueble: { marginTop: 12, gap: 6 },
  textosInmueble: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  direccion: { flex: 1 },
  pista: { height: 6, borderRadius: 3, backgroundColor: v2.colores.linea, overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 3, backgroundColor: v2.colores.tinta },
  grupo: { marginTop: 12, gap: 8 },
  unidades: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  unidad: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8 },
  textosUnidad: { flex: 1, minWidth: 0 },
  estadoUnidad: { fontSize: 12, fontFamily: fuentes.negrita },
});
