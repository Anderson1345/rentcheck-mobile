import { type ReactNode, useEffect, useId, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Pattern, Polygon, Rect } from 'react-native-svg';

import {
  TEXTO_ESTADO,
  UNIDADES_DE_EDIFICIO,
  etiquetaCortaDeUnidad,
  type UnidadConEstado,
} from '../../inmuebles/presentacion';
import { fuentes, v2 } from '../../tema';
import { useReducirMovimiento } from '../v2/useReducirMovimiento';

/** Alto de una ventana tocable, separación entre filas y entre columnas, relleno del muro. */
const ALTO_VENTANA = 44;
const SEPARACION_FILAS = 16;
const SEPARACION_COLUMNAS = 24;
const RELLENO_SUPERIOR = 22;
const RELLENO_INFERIOR = 28;
const ANCHO_EDIFICIO = 210;
const ANCHO_CASA = 172;
const ALTO_TECHO_CASA = 44;
/** Aire sobre el muro dentro del bloque de tinta (la barra de volver y editar). */
const ALTO_CABECERA = 74;

/** Colores de cada estado de ventana en la fachada: relleno, brillo, número y aro interior. */
const ASPECTO = {
  pagado: { fondo: v2.colores.ambar, brillo: '0 0 14px 2px rgba(246,196,83,0.5)', tinta: '#3A2A08' },
  mora: { fondo: v2.colores.brasa, brillo: '0 0 14px 2px rgba(232,105,63,0.55)', tinta: '#2B0E04' },
  libre: { fondo: v2.colores.ventanaApagada, brillo: 'inset 0 0 0 2px #3B4F48', tinta: '#8FA19A' },
} as const;

function aspectoDe(u: UnidadConEstado) {
  if (u.estado === 'AL_DIA') return ASPECTO.pagado;
  if (u.estado === 'EN_MORA') return ASPECTO.mora;
  return ASPECTO.libre;
}

/** Texto del estado que dice el lector: «Al día», «En mora»…; sin Panel, «sin estado». */
export const textoDeEstado = (u: UnidadConEstado) =>
  u.estado === null ? 'Sin estado' : TEXTO_ESTADO[u.estado];

function VentanaTocable({
  u,
  elegida,
  indice,
  onElegir,
}: {
  u: UnidadConEstado;
  elegida: boolean;
  indice: number;
  onElegir: () => void;
}) {
  const reducir = useReducirMovimiento();
  const [opacidad] = useState(() => new Animated.Value(reducir ? 1 : 0.1));
  useEffect(() => {
    if (reducir) {
      opacidad.setValue(1);
      return undefined;
    }
    opacidad.setValue(0.1);
    const animacion = Animated.timing(opacidad, {
      toValue: 1,
      duration: 500,
      delay: indice * 120,
      useNativeDriver: false,
    });
    animacion.start();
    return () => animacion.stop();
  }, [reducir, indice, opacidad]);
  const aspecto = aspectoDe(u);
  return (
    <View style={[estilos.marcoVentana, elegida && estilos.marcoElegida]}>
      <Pressable
        testID={`ventana-unidad-${u.unidad.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${u.unidad.nombre}, ${textoDeEstado(u)}`}
        accessibilityState={{ selected: elegida }}
        onPress={onElegir}
        hitSlop={4}
      >
        <Animated.View
          style={[
            estilos.ventana,
            { backgroundColor: aspecto.fondo, boxShadow: aspecto.brillo, opacity: opacidad },
          ]}
        >
          <Text allowFontScaling={false} style={[estilos.numero, { color: aspecto.tinta }]}>
            {etiquetaCortaDeUnidad(u.unidad.nombre)}
          </Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}

/**
 * La fachada tocable del detalle de un inmueble (maqueta Inmueble): el muro de ladrillo (casa con techo si
 * tiene menos de 3 unidades) sobre el bloque de tinta, con una ventana por unidad. Cada ventana es un
 * botón con el número de la unidad y su estado; la elegida lleva un aro de yeso. Se enciende en cascada
 * al montar (no con «reducir movimiento»).
 */
export function FachadaTocable({
  unidades,
  seleccionada,
  onElegir,
  reservaSuperior = ALTO_CABECERA,
  children,
}: {
  unidades: readonly UnidadConEstado[];
  seleccionada: string | null;
  onElegir: (unidadId: string) => void;
  /** Alto libre arriba del muro para la barra de volver y editar (suma el área segura superior). */
  reservaSuperior?: number;
  /** Lo que va sobre el bloque de tinta (volver y editar). */
  children?: ReactNode;
}) {
  const idPatron = `ladrillo${useId().replace(/\W/g, '')}`;
  const esCasa = unidades.length < UNIDADES_DE_EDIFICIO;
  const filas: UnidadConEstado[][] = [];
  for (let i = 0; i < unidades.length; i += 2) filas.push(unidades.slice(i, i + 2));
  const ancho = esCasa ? ANCHO_CASA : ANCHO_EDIFICIO;
  const altoMuro =
    RELLENO_SUPERIOR +
    Math.max(1, filas.length) * ALTO_VENTANA +
    Math.max(0, filas.length - 1) * SEPARACION_FILAS +
    RELLENO_INFERIOR;
  const altoTecho = esCasa ? ALTO_TECHO_CASA : 0;
  const colorMuro = esCasa ? v2.colores.casa : v2.colores.fachada;
  const colorJunta = esCasa ? v2.colores.casaHilada : v2.colores.fachadaHilada;
  const periodo = esCasa ? 8 : 13;
  return (
    <View testID="fachada-tocable" style={[estilos.bloque, { height: reservaSuperior + altoTecho + altoMuro + 12 }]}>
      <View style={estilos.barra}>{children}</View>
      <View style={[estilos.muroContenedor, { width: ancho + (esCasa ? 16 : 0) }]}>
        {esCasa ? (
          <Svg
            width={ancho + 16}
            height={altoTecho}
            viewBox={`0 0 ${ancho + 16} ${altoTecho}`}
            style={estilos.techoCasa}
          >
            <Polygon
              points={`${(ancho + 16) / 2},0 ${ancho + 16},${altoTecho} 0,${altoTecho}`}
              fill={v2.colores.techo}
            />
          </Svg>
        ) : (
          <View style={[estilos.techoEdificio, { width: ancho + 16 }]} />
        )}
        <View
          style={[
            estilos.muro,
            { width: ancho, height: altoMuro, marginHorizontal: esCasa ? 8 : 0 },
          ]}
        >
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <Pattern
                id={idPatron}
                patternUnits="userSpaceOnUse"
                x={0}
                y={altoMuro % periodo}
                width={periodo}
                height={periodo}
              >
                <Rect x={0} y={0} width={periodo} height={periodo} fill={colorMuro} />
                <Rect x={0} y={0} width={periodo} height={esCasa ? 1 : 2} fill={colorJunta} />
              </Pattern>
            </Defs>
            <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${idPatron})`} />
          </Svg>
          <View style={estilos.rejilla}>
            {filas.map((fila, f) => (
              <View key={f} style={estilos.filaVentanas}>
                {[0, 1].map((c) => {
                  const u = fila[c];
                  return (
                    <View key={c} style={estilos.celda}>
                      {u ? (
                        <VentanaTocable
                          u={u}
                          elegida={u.unidad.id === seleccionada}
                          indice={f * 2 + c}
                          onElegir={() => onElegir(u.unidad.id)}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={estilos.suelo} />
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    backgroundColor: v2.colores.tinta,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barra: { position: 'absolute', top: 0, left: 0, right: 0 },
  muroContenedor: { alignItems: 'center' },
  techoEdificio: {
    height: 16,
    borderRadius: 6,
    backgroundColor: v2.colores.techo,
    marginBottom: -4,
    zIndex: 1,
  },
  techoCasa: { marginBottom: -1 },
  muro: {
    overflow: 'hidden',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingTop: RELLENO_SUPERIOR,
    paddingHorizontal: 30,
  },
  rejilla: { rowGap: SEPARACION_FILAS },
  filaVentanas: { flexDirection: 'row', columnGap: SEPARACION_COLUMNAS },
  celda: { flex: 1, alignItems: 'stretch' },
  marcoVentana: { padding: 1, borderRadius: 26, borderWidth: 2.5, borderColor: 'transparent' },
  marcoElegida: { borderColor: v2.colores.yeso },
  ventana: {
    height: ALTO_VENTANA - 7,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  numero: { fontFamily: fuentes.extranegrita, fontSize: 12 },
  suelo: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: '#2E423A' },
});
