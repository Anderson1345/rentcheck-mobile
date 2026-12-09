import { type ReactNode, useState } from 'react';
import { type LayoutChangeEvent, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { v5 } from '../../tema';
import { trazoTroquel } from './troquel';

interface Props {
  children: ReactNode;
  /** Caja exterior (márgenes, inclinación). */
  style?: StyleProp<ViewStyle>;
  /** Relleno interior. */
  estiloContenido?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Espacio bajo el papel que ocupa la sombra. */
const SOMBRA = 8;

/**
 * Recibo o documento: superficie papel con sombra suave y borde troquelado arriba y abajo. El troquel se
 * dibuja con SVG cuando se conoce el tamaño; antes de eso es un rectángulo del mismo color.
 */
export function Papel({ children, style, estiloContenido, testID = 'papel' }: Props) {
  const [medidas, setMedidas] = useState<{ ancho: number; alto: number } | null>(null);

  function medir(evento: LayoutChangeEvent) {
    const { width, height } = evento.nativeEvent.layout;
    const ancho = Math.round(width);
    const alto = Math.round(height);
    if (ancho !== medidas?.ancho || alto !== medidas?.alto) setMedidas({ ancho, alto });
  }

  const trazo = medidas ? trazoTroquel(medidas.ancho, medidas.alto) : '';
  return (
    <View testID={testID} onLayout={medir} style={[!trazo && estilos.sinMedir, style]}>
      {medidas && trazo ? (
        <Svg
          width={medidas.ancho}
          height={medidas.alto + SOMBRA}
          style={estilos.fondo}
          pointerEvents="none"
        >
          <Path d={trazo} transform="translate(0 6)" fill="rgba(15,26,23,0.05)" />
          <Path d={trazo} transform="translate(0 2)" fill="rgba(15,26,23,0.09)" />
          <Path d={trazo} fill={v5.colores.papel} />
        </Svg>
      ) : null}
      <View style={[estilos.contenido, estiloContenido]}>{children}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  sinMedir: { backgroundColor: v5.colores.papel },
  fondo: { position: 'absolute', left: 0, top: 0 },
  contenido: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 20 },
});
