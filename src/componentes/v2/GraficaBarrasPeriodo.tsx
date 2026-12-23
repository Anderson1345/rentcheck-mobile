import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';

import { v2 } from '../../tema';
import { altoDeBarra, leyendaDeUnidad, rotuloDeEscala, topeDeEscala, unidadDeEscala } from './escalaGrafica';
import { Rayado } from './Rayado';
import { TextoV2 } from './TextoV2';
import { useReducirMovimiento } from './useReducirMovimiento';

/** Una barra de la gráfica: un mes (o el período que sea) con lo aprobado y, si el dato existe, lo demás. */
export interface BarraPeriodo {
  /** Identifica la barra al seleccionarla («2026-12»). */
  clave: string;
  /** Rótulo bajo la barra («Dic»). El mes en curso lleva «*» (lo agrega la gráfica). */
  etiqueta: string;
  /** Aprobado, en centavos: la barra ámbar. */
  aprobadoCentavos: number;
  /** En revisión, en centavos: el tramo rayado que se apila sobre lo aprobado. Solo si hay dato. */
  enRevisionCentavos?: number;
  /** Esperado, en centavos: el contorno de tinta detrás de la barra. Solo si hay dato. */
  esperadoCentavos?: number;
  /** El mes en curso: su rótulo lleva «*». */
  enCurso?: boolean;
  /** Lo que lee el lector de pantalla: «diciembre: $ 5.850.000 aprobados de $ 10.100.000, en curso». */
  descripcion: string;
}

interface Props {
  barras: readonly BarraPeriodo[];
  /** Clave de la barra seleccionada (o null si no hay). */
  seleccionada: string | null;
  /** Tocar una barra la selecciona. */
  onSeleccionar: (clave: string) => void;
  /** Texto a la derecha de la unidad, sobre la gráfica («Corte 3 dic. 2026»). */
  notaDerecha?: string;
  /** Qué significan la barra y el contorno, si no son lo aprobado y lo esperado («2026» y «2025»). */
  leyenda?: { barra: string; contorno: string };
  testID?: string;
}

const ALTO_TOTAL = 170;
/** Alto que alcanza el tope de la escala (deja 10 px de aire arriba para el rótulo de la línea guía). */
const ALTO_ESCALA = 160;
const MARGEN_ROTULOS = 24;

/**
 * Gráfica de barras por período (Ingresos): lo aprobado en ámbar, lo que está en revisión rayado y apilado
 * encima, y lo esperado como un contorno de tinta detrás. La escala sale de los propios datos (tope
 * redondo y una línea guía a la mitad), el mes en curso lleva «*» y tocar una barra la selecciona. Las
 * barras crecen desde la base al montar (no con «reducir movimiento»). Solo se dibuja lo que se entrega:
 * si ninguna barra trae «en revisión» o «esperado», la leyenda no los nombra.
 */
export function GraficaBarrasPeriodo({
  barras,
  seleccionada,
  onSeleccionar,
  notaDerecha,
  leyenda = { barra: 'Aprobado', contorno: 'Esperado' },
  testID = 'grafica-barras-periodo',
}: Props) {
  const reducir = useReducirMovimiento();
  const maximo = Math.max(
    0,
    ...barras.map((b) =>
      Math.max(b.aprobadoCentavos + (b.enRevisionCentavos ?? 0), b.esperadoCentavos ?? 0),
    ),
  );
  const tope = topeDeEscala(maximo);
  const unidad = unidadDeEscala(tope);
  const hueco = barras.length > 6 ? 5 : 10;
  const hayRevision = barras.some((b) => (b.enRevisionCentavos ?? 0) > 0);
  const hayEsperado = barras.some((b) => b.esperadoCentavos !== undefined);
  const margenSuperior = ALTO_TOTAL - ALTO_ESCALA;

  return (
    <View testID={testID}>
      <View style={estilos.encabezado}>
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
          {leyendaDeUnidad(unidad)}
        </TextoV2>
        {notaDerecha ? (
          <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
            {notaDerecha}
          </TextoV2>
        ) : null}
      </View>

      <View style={estilos.zona}>
        <View style={[estilos.guia, { top: margenSuperior }]} />
        <TextoV2
          testID="rotulo-escala-tope"
          variante="etiquetaGrupo"
          cifras
          color={v2.colores.textoMes}
          style={[estilos.rotulo, { top: margenSuperior - 16 }]}
        >
          {rotuloDeEscala(tope, unidad)}
        </TextoV2>
        <View style={[estilos.guia, { top: margenSuperior + ALTO_ESCALA / 2 }]} />
        <TextoV2
          testID="rotulo-escala-mitad"
          variante="etiquetaGrupo"
          cifras
          color={v2.colores.textoMes}
          style={[estilos.rotulo, { top: margenSuperior + ALTO_ESCALA / 2 - 16 }]}
        >
          {rotuloDeEscala(tope / 2, unidad)}
        </TextoV2>
        <View style={estilos.base} />

        <View style={[estilos.barras, { columnGap: hueco }]}>
          {barras.map((barra, indice) => (
            <Columna
              key={barra.clave}
              barra={barra}
              tope={tope}
              seleccionada={barra.clave === seleccionada}
              animar={!reducir}
              retardo={indice * 50}
              onPress={() => onSeleccionar(barra.clave)}
            />
          ))}
        </View>
      </View>

      <View style={[estilos.meses, { columnGap: hueco }]}>
        {barras.map((barra) => (
          <TextoV2
            key={barra.clave}
            variante="etiquetaGrupo"
            mayusculas
            numberOfLines={1}
            color={barra.clave === seleccionada ? v2.colores.tinta : v2.colores.textoMes}
            style={estilos.mes}
          >
            {`${barra.etiqueta}${barra.enCurso ? '*' : ''}`}
          </TextoV2>
        ))}
      </View>

      <View style={estilos.leyenda}>
        <ItemLeyenda texto={leyenda.barra} muestra={<View style={[estilos.muestra, estilos.muestraAmbar]} />} />
        {hayRevision ? (
          <ItemLeyenda
            texto="En revisión"
            muestra={<Rayado periodo={4} style={estilos.muestra} />}
          />
        ) : null}
        {hayEsperado ? (
          <ItemLeyenda texto={leyenda.contorno} muestra={<View style={[estilos.muestra, estilos.muestraContorno]} />} />
        ) : null}
      </View>
    </View>
  );
}

function ItemLeyenda({ texto, muestra }: { texto: string; muestra: React.ReactNode }) {
  return (
    <View style={estilos.itemLeyenda}>
      {muestra}
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec} style={estilos.textoLeyenda}>
        {texto}
      </TextoV2>
    </View>
  );
}

function Columna({
  barra,
  tope,
  seleccionada,
  animar,
  retardo,
  onPress,
}: {
  barra: BarraPeriodo;
  tope: number;
  seleccionada: boolean;
  animar: boolean;
  retardo: number;
  onPress: () => void;
}) {
  const revision = barra.enRevisionCentavos ?? 0;
  const hAprobado = altoDeBarra(barra.aprobadoCentavos, tope, ALTO_ESCALA);
  const hApilado = altoDeBarra(barra.aprobadoCentavos + revision, tope, ALTO_ESCALA);
  const hRevision = Math.max(0, hApilado - hAprobado);
  const hEsperado =
    barra.esperadoCentavos === undefined ? 0 : altoDeBarra(barra.esperadoCentavos, tope, ALTO_ESCALA);
  // Con lo aprobado igual o por encima de lo esperado, la barra cierra con las esquinas redondeadas.
  const redondeada = barra.esperadoCentavos === undefined || barra.aprobadoCentavos >= barra.esperadoCentavos;
  const [crecimiento] = useState(() => new Animated.Value(animar ? 0 : 1));

  useEffect(() => {
    if (!animar) {
      crecimiento.setValue(1);
      return undefined;
    }
    crecimiento.setValue(0);
    const animacion = Animated.timing(crecimiento, {
      toValue: 1,
      duration: 600,
      delay: retardo,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: false,
    });
    animacion.start();
    return () => animacion.stop();
  }, [animar, retardo, crecimiento]);

  return (
    <Pressable
      testID="barra-periodo"
      accessibilityRole="button"
      accessibilityLabel={barra.descripcion}
      accessibilityState={{ selected: seleccionada }}
      onPress={onPress}
      style={estilos.columna}
    >
      {barra.esperadoCentavos !== undefined ? (
        <View
          testID="barra-esperado"
          style={[
            estilos.esperado,
            {
              height: hEsperado,
              boxShadow: `inset 0 0 0 ${seleccionada ? 2.5 : 1.5}px ${v2.colores.tinta}`,
            },
          ]}
        />
      ) : null}
      {hRevision > 0 ? (
        <Rayado
          borde={false}
          style={[estilos.revision, { bottom: hAprobado, height: hRevision }]}
        />
      ) : null}
      <Animated.View
        testID="barra-aprobado"
        style={[
          estilos.aprobado,
          {
            height: hAprobado,
            backgroundColor: seleccionada ? v2.colores.ambar : v2.colores.ambarApagado,
            borderTopLeftRadius: redondeada ? 5 : 0,
            borderTopRightRadius: redondeada ? 5 : 0,
            transform: [{ scaleY: crecimiento }],
            transformOrigin: '50% 100%',
          },
        ]}
      />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  encabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  zona: { height: ALTO_TOTAL, marginTop: 8 },
  guia: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: v2.colores.lineaGuia,
  },
  rotulo: { position: 'absolute', right: 0, fontSize: 10 },
  base: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: v2.medidas.lineaGruesa,
    borderColor: v2.colores.tinta,
  },
  barras: {
    position: 'absolute',
    left: 0,
    right: MARGEN_ROTULOS,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  columna: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  esperado: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  revision: { position: 'absolute', left: 0, right: 0 },
  aprobado: { width: '100%' },
  meses: { flexDirection: 'row', marginRight: MARGEN_ROTULOS, marginTop: 6 },
  mes: { flex: 1, textAlign: 'center', fontSize: 10, letterSpacing: 0.4 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 12 },
  itemLeyenda: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoLeyenda: { fontSize: 12, lineHeight: 16 },
  muestra: { width: 12, height: 12, borderRadius: 3, overflow: 'hidden' },
  muestraAmbar: { backgroundColor: v2.colores.ambar },
  muestraContorno: { boxShadow: `inset 0 0 0 1.5px ${v2.colores.tinta}` },
});
