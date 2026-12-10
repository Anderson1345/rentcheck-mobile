import { useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import { v2, v5 } from '../../tema';
import { usePreferenciaMovimiento } from './usePreferenciaMovimiento';
import { vibrarAdvertencia, vibrarExito } from './vibrar';

export type TipoSello = 'pagado' | 'abono' | 'rechazado' | 'registrado';

interface Props {
  tipo: TipoSello;
  /** Línea pequeña bajo la palabra, ya formateada («8 dic 2026»). */
  fecha?: string;
  /** Cae al montarse (escala 1,9 → 1) y vibra. Para volver a ponerlo, móntalo con otra `key`. */
  animar?: boolean;
  tamano?: 'normal' | 'pequeno';
  /** Posición sobre el papel o el comprobante. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SELLOS: Record<TipoSello, { texto: string; color: string }> = {
  pagado: { texto: 'PAGADO', color: v5.colores.sello },
  abono: { texto: 'ABONO', color: v5.colores.sello },
  rechazado: { texto: 'RECHAZADO', color: v5.colores.ladrillo },
  registrado: { texto: 'REGISTRADO', color: v5.colores.tinta },
};

const GIRO = '-9deg';
const OPACIDAD = 0.9;

export function Sello({
  tipo,
  fecha,
  animar = false,
  tamano = 'normal',
  style,
  testID = 'sello',
}: Props) {
  // Lo que valía al montarse: el sello cae una sola vez.
  const [alMontar] = useState({ animar, tipo });
  const reducir = usePreferenciaMovimiento();
  const [progreso] = useState(() => new Animated.Value(animar ? 0 : 1));

  useEffect(() => {
    if (!alMontar.animar) return;
    if (alMontar.tipo === 'rechazado') vibrarAdvertencia();
    else vibrarExito();
  }, [alMontar]);

  useEffect(() => {
    if (!alMontar.animar || reducir !== false) return undefined;
    const caida = Animated.timing(progreso, {
      toValue: 1,
      duration: 550,
      easing: Easing.bezier(0.2, 0.9, 0.25, 1.2),
      useNativeDriver: true,
    });
    caida.start();
    return () => caida.stop();
  }, [alMontar, reducir, progreso]);

  const quieto = !alMontar.animar || reducir === true;
  const movimiento = quieto
    ? { opacity: OPACIDAD, transform: [{ rotate: GIRO }] }
    : {
        opacity: progreso.interpolate({
          inputRange: [0, 0.65, 1],
          outputRange: [0, 1, OPACIDAD],
        }),
        transform: [
          { scale: progreso.interpolate({ inputRange: [0, 1], outputRange: [1.9, 1] }) },
          { rotate: progreso.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', GIRO] }) },
        ],
      };

  const { texto, color } = SELLOS[tipo];
  const pequeno = tamano === 'pequeno';
  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={[`Sello: ${texto.toLowerCase()}`, fecha].filter(Boolean).join(', ')}
      style={[
        estilos.sello,
        pequeno && estilos.pequeno,
        { borderColor: color, borderStyle: tipo === 'abono' ? 'dashed' : 'solid' },
        movimiento,
        style,
      ]}
    >
      <Text style={[estilos.texto, pequeno && estilos.textoPequeno, { color }]}>{texto}</Text>
      {fecha ? <Text style={[estilos.fecha, { color }]}>{fecha}</Text> : null}
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  sello: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  pequeno: { paddingHorizontal: 9, paddingVertical: 4 },
  texto: { fontFamily: v2.fuentes.tituloFuerte, fontSize: 22, letterSpacing: 2 },
  textoPequeno: { fontSize: 15 },
  fecha: {
    fontFamily: v2.fuentes.monoFuerte,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 2,
  },
});
