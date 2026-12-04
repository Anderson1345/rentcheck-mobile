import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { v2 } from '../../tema';
import { TextoV2 } from './TextoV2';
import { useReducirMovimiento } from './useReducirMovimiento';

/** Ancho de la perilla y margen de la pista: la perilla recorre `ancho - 62` px. */
const PERILLA = 52;
const MARGEN = 5;
const RECORRIDO_RESPALDO = 284;
const UMBRAL_COLOR_TEXTO = 120;

interface Props {
  /** Texto de la pista: «Desliza para aprobar y emitir recibo». */
  texto: string;
  /** Lo que dice el lector de pantalla: «Aprobar pago de Sofía Herrera». */
  accessibilityLabel: string;
  /** Se llama UNA vez, cuando la llave llega a más del 85 % o se activa con el lector de pantalla. */
  onConfirmar: () => void;
  deshabilitado?: boolean;
  /** Cambiar este número devuelve la llave al inicio (p. ej. si el servidor rechazó la acción). */
  reinicio?: number;
  testID?: string;
}

/**
 * «Deslizar la llave»: gesto deliberado para aprobar o enviar un pago. Pista de tinta de 62 px con la
 * perilla (ícono de llave) a la izquierda; al arrastrar, un relleno ámbar la sigue. Si se suelta pasando
 * el 85 % del recorrido se confirma; si no, la perilla vuelve. Un toque suelto NO confirma. Con lector
 * de pantalla, la acción «activar» (doble toque) confirma sin arrastrar.
 */
export function DeslizarParaConfirmar({
  texto,
  accessibilityLabel,
  onConfirmar,
  deshabilitado = false,
  reinicio = 0,
  testID = 'deslizar-para-confirmar',
}: Props) {
  const reducir = useReducirMovimiento();
  const [ancho, setAncho] = useState(0);
  const [pasado, setPasado] = useState(false);
  // «Hecho» va ligado al número de reinicio: al cambiar, el botón vuelve solo al inicio.
  const [hechoEn, setHechoEn] = useState<number | null>(null);
  const hecho = hechoEn === reinicio;
  const [x] = useState(() => new Animated.Value(0));
  const valor = useRef(0);
  const inicio = useRef(0);
  const arrastrando = useRef(false);
  const confirmado = useRef(false);
  const [invitacion] = useState(() => new Animated.Value(0));

  const maximo = ancho > 0 ? ancho - PERILLA - MARGEN * 2 : RECORRIDO_RESPALDO;

  useEffect(() => {
    const id = x.addListener(({ value }) => {
      valor.current = value;
      setPasado(value > UMBRAL_COLOR_TEXTO);
    });
    return () => x.removeListener(id);
  }, [x]);

  // «Reiniciar»: vuelve la llave al inicio y permite confirmar otra vez.
  useEffect(() => {
    confirmado.current = false;
    arrastrando.current = false;
    x.setValue(0);
  }, [reinicio, x]);

  // La llave invita a deslizar con un pequeño vaivén mientras espera (no con «reducir movimiento»).
  const invitar = !reducir && !deshabilitado && !hecho;
  useEffect(() => {
    if (!invitar) {
      invitacion.setValue(0);
      return undefined;
    }
    const bucle = Animated.loop(
      Animated.sequence([
        Animated.timing(invitacion, { toValue: 1, duration: 700, useNativeDriver: false }),
        Animated.timing(invitacion, { toValue: 0, duration: 700, useNativeDriver: false }),
      ]),
    );
    bucle.start();
    return () => bucle.stop();
  }, [invitar, invitacion]);

  function mover(a: number, rapido = false) {
    if (reducir || rapido) x.setValue(a);
    else Animated.timing(x, { toValue: a, duration: 250, useNativeDriver: false }).start();
  }

  function confirmar() {
    if (confirmado.current || deshabilitado) return;
    confirmado.current = true;
    setHechoEn(reinicio);
    mover(maximo);
    onConfirmar();
  }

  function soltar() {
    if (!arrastrando.current) return;
    arrastrando.current = false;
    if (valor.current > maximo * v2.medidas.umbralLlave) confirmar();
    else mover(0);
  }

  function alAgarrar(e: GestureResponderEvent) {
    if (deshabilitado || confirmado.current) return;
    arrastrando.current = true;
    x.stopAnimation();
    inicio.current = e.nativeEvent.pageX - valor.current;
  }

  function alMover(e: GestureResponderEvent) {
    if (!arrastrando.current) return;
    const nuevo = Math.max(0, Math.min(maximo, e.nativeEvent.pageX - inicio.current));
    x.setValue(nuevo);
  }

  function alAccesibilidad(e: AccessibilityActionEvent) {
    if (e.nativeEvent.actionName === 'activate') confirmar();
  }

  const relleno = Animated.add(x, PERILLA + MARGEN);
  const vaiven = invitacion.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });

  return (
    <View
      testID={testID}
      onLayout={(e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width)}
      style={[estilos.pista, deshabilitado && estilos.apagada]}
    >
      <Animated.View style={[estilos.relleno, { width: relleno }]} />
      <TextoV2
        variante="accion"
        color={pasado || hecho ? v2.colores.tinta : v2.colores.yeso}
        numberOfLines={1}
        style={estilos.texto}
      >
        {texto}
      </TextoV2>
      <Animated.View
        testID={`${testID}-perilla`}
        accessible
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint="Arrastra la llave hasta el final, o actívala con el lector de pantalla, para confirmar."
        accessibilityState={{ disabled: deshabilitado }}
        accessibilityActions={[{ name: 'activate', label: accessibilityLabel }]}
        onAccessibilityAction={alAccesibilidad}
        onStartShouldSetResponder={() => !deshabilitado && !confirmado.current}
        onMoveShouldSetResponder={() => !deshabilitado && !confirmado.current}
        onResponderTerminationRequest={() => false}
        onResponderGrant={alAgarrar}
        onResponderMove={alMover}
        onResponderRelease={soltar}
        onResponderTerminate={soltar}
        style={[estilos.perilla, { transform: [{ translateX: x }] }]}
      >
        <Animated.View style={{ transform: [{ translateX: vaiven }] }}>
          <Svg width={26} height={26} viewBox="0 0 30 16" fill="none" accessibilityElementsHidden>
            <Circle cx={7} cy={8} r={5.2} stroke={v2.colores.tinta} strokeWidth={2.6} />
            <Path
              d="M12.5 8H28M23 8v5M27 8v4"
              stroke={v2.colores.tinta}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pista: {
    height: v2.medidas.pistaLlave,
    borderRadius: 20,
    backgroundColor: v2.colores.tinta,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  apagada: { opacity: 0.5 },
  relleno: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 20,
    backgroundColor: v2.colores.ambar,
  },
  texto: { marginLeft: 76, marginRight: 16 },
  perilla: {
    position: 'absolute',
    top: MARGEN,
    left: MARGEN,
    width: PERILLA,
    height: PERILLA,
    borderRadius: 16,
    backgroundColor: v2.colores.yeso,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
