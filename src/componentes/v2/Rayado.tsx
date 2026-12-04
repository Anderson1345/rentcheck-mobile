import { type ReactNode, useId } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { v2 } from '../../tema';

interface Props {
  /** Color de fondo entre las rayas (yeso, o ambarSuave sobre la fachada). */
  fondo?: string;
  trazo?: string;
  /** Rayas de 2 px cada `periodo` px, a 45°. */
  periodo?: number;
  /** Borde de 1,5 px del color del trazo (por defecto, sí). */
  borde?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * El rayado de «en revisión»: el patrón que reemplaza al repeating-linear-gradient(-45deg, tinta 0 2px,
 * yeso 2px 5px) del diseño. Es un patrón SVG pequeño que se repite, recortado al tamaño y a los radios
 * que le dé `style` (la ventana, la barra apilada, un segmento de gráfica).
 */
export function Rayado({
  fondo = v2.colores.yeso,
  trazo = v2.colores.tinta,
  periodo = 5,
  borde = true,
  style,
  children,
}: Props) {
  const id = `rayado${useId().replace(/\W/g, '')}`;
  return (
    <View
      testID="rayado"
      style={[
        estilos.caja,
        borde && { borderWidth: v2.medidas.lineaGruesa, borderColor: trazo },
        style,
      ]}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern
            id={id}
            patternUnits="userSpaceOnUse"
            width={periodo}
            height={periodo}
            patternTransform="rotate(45)"
          >
            <Rect x={0} y={0} width={periodo} height={periodo} fill={fondo} />
            <Rect x={0} y={0} width={2} height={periodo} fill={trazo} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { overflow: 'hidden' },
});
