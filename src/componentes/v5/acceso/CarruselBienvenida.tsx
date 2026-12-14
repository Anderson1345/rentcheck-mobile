import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { conAlfa, fuentes, v5 } from '@/tema';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { usePreferenciaMovimiento } from '../usePreferenciaMovimiento';

// Las tres escenas de la maqueta (V5Bienvenida): foto, ceja, titular y subtítulo van juntos.
const ESCENAS = [
  {
    fuente: require('../../../../assets/bienvenida/1.jpg'),
    alt: 'Calle con edificios de ladrillo',
    ceja: 'Arriendos en Colombia',
    titulo: 'Tus arriendos, en orden',
    texto: 'Contratos, pagos y recibos de todos tus inmuebles en un solo lugar.',
  },
  {
    fuente: require('../../../../assets/bienvenida/2.jpg'),
    alt: 'Edificio de apartamentos con balcones',
    ceja: 'Para los dos lados',
    titulo: 'El inquilino reporta, tú apruebas',
    texto: 'Llega la foto del comprobante, la revisas y el recibo sale solo.',
  },
  {
    fuente: require('../../../../assets/bienvenida/3.jpg'),
    alt: 'Edificio de noche con ventanas encendidas',
    ceja: 'De un vistazo',
    titulo: 'Cada ventana encendida es un arriendo al día',
    texto: 'Mira quién pagó y quién no, sin revisar cuadernos.',
  },
] as const;
const INTERVALO = 6000;
const ALTO_VENTANA = 22;

interface Props {
  /** Va arriba del panel, antes de las ventanitas (el aviso de sesión vencida). */
  aviso?: ReactNode;
  /** Lo de abajo del panel: las dos entradas y el enlace «Ya tengo cuenta · Entrar». */
  children: ReactNode;
}

/**
 * La bienvenida de la maqueta v5 (capturas 01 y 02): la foto arriba, con esquinas inferiores
 * redondeadas, y debajo el panel crema con las ventanitas, la ceja, el titular y las entradas.
 * Las fotos cambian con fundido y un leve acercamiento; se pasan con el dedo o con las ventanitas y se
 * pausan con el botón. Con «Reducir movimiento» no avanzan solas ni se animan.
 */
export function CarruselBienvenida({ aviso, children }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const reducir = usePreferenciaMovimiento();
  const [indice, setIndice] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [anterior, setAnterior] = useState<number | null>(null);
  const [fundido] = useState(() => new Animated.Value(1));
  const [acercamiento] = useState(() => new Animated.Value(0));
  const [progreso] = useState(() => new Animated.Value(1));
  const indiceAnimado = useRef(0);
  const animar = reducir === false && !pausa;

  const irA = useCallback((destino: number) => {
    if (destino === indice) return;
    fundido.setValue(animar ? 0 : 1);
    setAnterior(animar ? indice : null);
    setIndice(destino);
  }, [animar, fundido, indice]);
  const mover = useCallback(
    (direccion: number) => irA((indice + direccion + ESCENAS.length) % ESCENAS.length),
    [indice, irA],
  );

  // Cada foto recibe un intervalo completo, también después de un gesto o al reanudar.
  useEffect(() => {
    if (!animar) return;
    const reloj = setTimeout(() => mover(1), INTERVALO);
    return () => clearTimeout(reloj);
  }, [animar, mover]);

  useEffect(() => {
    if (!animar) {
      // Quieta: la foto actual completa y su ventanita encendida (sin saltos al pausar).
      fundido.setValue(1);
      progreso.setValue(1);
      if (reducir !== false) acercamiento.setValue(0);
      return;
    }
    if (indiceAnimado.current !== indice) {
      acercamiento.setValue(0);
      indiceAnimado.current = indice;
    }
    progreso.setValue(0);
    const transicion = Animated.parallel([
      Animated.timing(fundido, { toValue: 1, duration: 480, useNativeDriver: true }),
      Animated.timing(acercamiento, { toValue: 1, duration: INTERVALO, useNativeDriver: true }),
      Animated.timing(progreso, {
        toValue: 1,
        duration: INTERVALO,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]);
    transicion.start();
    return () => transicion.stop();
  }, [acercamiento, animar, fundido, indice, progreso, reducir]);

  const gestos = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.5,
    onPanResponderRelease: (_, { dx }) => {
      if (Math.abs(dx) >= 40) mover(dx < 0 ? 1 : -1);
    },
  }).panHandlers, [mover]);

  const escena = ESCENAS[indice];
  return (
    <View style={estilos.marco}>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={estilos.contenido}
      >
        <View testID="foto-bienvenida" style={estilos.foto} {...gestos}>
          {anterior !== null && anterior !== indice ? (
            <Animated.Image source={ESCENAS[anterior].fuente} resizeMode="cover"
              accessible={false} style={[StyleSheet.absoluteFill, estilos.imagen]} />
          ) : null}
          <Animated.Image
            key={indice}
            source={escena.fuente}
            resizeMode="cover"
            accessible
            accessibilityRole="image"
            accessibilityLabel={escena.alt}
            accessibilityActions={[{ name: 'increment', label: 'Foto siguiente' }, { name: 'decrement', label: 'Foto anterior' }]}
            onAccessibilityAction={({ nativeEvent }) => {
              if (nativeEvent.actionName === 'increment') mover(1);
              if (nativeEvent.actionName === 'decrement') mover(-1);
            }}
            style={[StyleSheet.absoluteFill, estilos.imagen, {
              opacity: fundido,
              transform: [{ scale: acercamiento.interpolate({ inputRange: [0, 1], outputRange: [1, 1.055] }) }],
            }]}
          />
          <View style={[estilos.barra, { top: top + 16 }]} pointerEvents="box-none">
            <View style={estilos.pastilla}>
              <View style={estilos.ventanaMarca} />
              <Text style={estilos.marca}>RentCheck</Text>
            </View>
            {reducir === false ? (
              <Pressable
                testID="pausa-bienvenida"
                accessibilityRole="button"
                accessibilityLabel={pausa ? 'Reanudar fotos' : 'Pausar fotos'}
                onPress={() => setPausa((previa) => !previa)}
                style={({ pressed }) => [estilos.pausa, pressed && estilos.presionado]}
              >
                <IconoPausa pausado={pausa} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={[estilos.panel, { paddingBottom: bottom + 18 }]}>
          {aviso}
          <View style={estilos.indicadores} accessibilityRole="tablist" accessibilityLabel="Fotos de la bienvenida">
            {ESCENAS.map(({ alt }, posicion) => {
              // Las ya vistas y la actual (quieta) van encendidas; la actual en marcha se va llenando.
              const encendida = posicion < indice || (posicion === indice && !animar);
              const llenando = posicion === indice && animar;
              return (
                <Pressable
                  key={alt}
                  testID={`ventana-foto-${posicion + 1}`}
                  accessibilityRole="tab"
                  accessibilityLabel={`Foto ${posicion + 1} de ${ESCENAS.length}`}
                  accessibilityState={{ selected: posicion === indice }}
                  onPress={() => irA(posicion)}
                  style={estilos.pestanaFoto}
                >
                  <View style={estilos.ventana}>
                    <Animated.View
                      style={[
                        estilos.llena,
                        !encendida && !llenando && estilos.vacia,
                        llenando && {
                          transform: [{
                            translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [ALTO_VENTANA, 0] }),
                          }],
                        },
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
            <Ceja style={estilos.ceja}>{escena.ceja}</Ceja>
          </View>
          <Animated.View style={[estilos.texto, { opacity: fundido }]}>
            <Titular tamano={31} style={estilos.titular}>{escena.titulo}</Titular>
            <Text style={estilos.subtitulo}>{escena.texto}</Text>
          </Animated.View>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

function IconoPausa({ pausado }: { pausado: boolean }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {pausado ? (
        <Path d="M8 5l11 7-11 7z" fill={v5.colores.crema} />
      ) : (
        <>
          <Rect x={6} y={5} width={4} height={14} rx={1} fill={v5.colores.crema} />
          <Rect x={14} y={5} width={4} height={14} rx={1} fill={v5.colores.crema} />
        </>
      )}
    </Svg>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { flexGrow: 1 },
  foto: {
    flexGrow: 1,
    minHeight: 260,
    overflow: 'hidden',
    backgroundColor: v5.colores.tinta,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  imagen: { width: '100%', height: '100%' },
  barra: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pastilla: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: v5.colores.tinta,
  },
  ventanaMarca: {
    width: 12,
    height: 16,
    backgroundColor: v5.colores.ambar,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  marca: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.crema },
  pausa: {
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    borderRadius: 16,
    backgroundColor: v5.colores.tinta,
    borderWidth: 1,
    borderColor: conAlfa(v5.colores.crema, 0.25),
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { opacity: 0.7 },
  panel: { paddingHorizontal: 20, paddingTop: 20, gap: 0 },
  indicadores: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  pestanaFoto: { width: 32, height: v5.medidas.areaTactil, alignItems: 'center', justifyContent: 'flex-end' },
  // La ventanita: arco arriba y base casi recta, como las del logotipo.
  ventana: {
    width: 16,
    height: ALTO_VENTANA,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: v5.colores.tinta,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  llena: { ...StyleSheet.absoluteFill, backgroundColor: v5.colores.ambar },
  vacia: { opacity: 0 },
  ceja: { marginLeft: 6, paddingBottom: 10, flexShrink: 1 },
  texto: { minHeight: 150, marginTop: 2 },
  titular: { marginTop: 6 },
  subtitulo: {
    marginTop: 8,
    fontFamily: fuentes.media,
    fontSize: 15.5,
    lineHeight: 23,
    color: v5.colores.texto,
  },
});
