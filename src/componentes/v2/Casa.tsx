import { useId } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, Pattern, Polygon, Rect } from 'react-native-svg';

import { v2 } from '../../tema';
import { LuzDeVentana } from './Fachada';
import type { VentanaDeFachada } from './ventanasFachada';
import { useReducirMovimiento } from './useReducirMovimiento';

interface Props {
  ancho?: number;
  alto?: number;
  /** Las ventanas de la casa, en fila (una por unidad). */
  ventanas: readonly VentanaDeFachada[];
  tamanoVentana?: { ancho: number; alto: number };
  animar?: boolean;
  /** Pausa antes de empezar a encender, en milisegundos. */
  retardoInicial?: number;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

const ALTO_TECHO = 22;

/**
 * Ilustración de una casa: muro de ladrillo claro con hiladas y techo triangular de ladrillo oscuro, con
 * las ventanas de sus unidades en fila. Se enciende igual que la fachada.
 */
export function Casa({
  ancho = 70,
  alto = 64,
  ventanas,
  tamanoVentana = { ancho: 14, alto: 18 },
  animar = true,
  retardoInicial = 700,
  accessibilityLabel,
  style,
}: Props) {
  const reducir = useReducirMovimiento();
  const idPatron = `casa${useId().replace(/\W/g, '')}`;
  return (
    <View
      testID="casa"
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      // El techo sobresale 6 px a cada lado y 20 px por arriba.
      style={[{ width: ancho, height: alto, marginTop: ALTO_TECHO - 2 }, style]}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern
            id={idPatron}
            patternUnits="userSpaceOnUse"
            x={0}
            y={alto % 8}
            width={8}
            height={8}
          >
            <Rect x={0} y={0} width={8} height={8} fill={v2.colores.casa} />
            <Rect x={0} y={0} width={8} height={1} fill={v2.colores.casaHilada} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${idPatron})`} />
      </Svg>
      <Svg
        width={ancho + 12}
        height={ALTO_TECHO}
        viewBox={`0 0 ${ancho + 12} ${ALTO_TECHO}`}
        style={estilos.techo}
      >
        <Polygon
          points={`${(ancho + 12) / 2},0 ${ancho + 12},${ALTO_TECHO} 0,${ALTO_TECHO}`}
          fill={v2.colores.techo}
        />
      </Svg>
      <View style={estilos.ventanas}>
        {ventanas.map((ventana, i) => (
          <LuzDeVentana
            key={i}
            ventana={ventana}
            tamano={tamanoVentana}
            animar={animar && !reducir}
            retardo={retardoInicial + i * 200}
          />
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  techo: { position: 'absolute', top: -ALTO_TECHO + 2, left: -6 },
  ventanas: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: 10,
    paddingTop: 6,
  },
});
