import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { v6 } from '../../tema';

/** Ancho aproximado de cada onda del borde de abajo. */
const ONDA = 18;
const ALTO = 9;

/** El borde de abajo de un recibo, con ondas de lado a lado. */
export function trazoOndas(ancho: number): string {
  const cuantas = Math.max(1, Math.round(ancho / ONDA));
  const paso = ancho / cuantas;
  const onda = `q ${-paso / 2} ${-ALTO * 1.6} ${-paso} 0`;
  return `M0 0 H${ancho} V${ALTO} ${Array.from({ length: cuantas }, () => onda).join(' ')} Z`;
}

/** Un recibo: papel blanco con sombra y el borde de abajo cortado en ondas. */
export function PapelRecibo({ children, testID = 'papel' }: { children: ReactNode; testID?: string }) {
  const [ancho, setAncho] = useState(0);
  return (
    <View
      testID={testID}
      onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}
      style={estilos.papel}
    >
      <View style={estilos.contenido}>{children}</View>
      {ancho > 0 ? (
        <Svg width={ancho} height={ALTO} style={estilos.borde} pointerEvents="none">
          <Path d={trazoOndas(ancho)} fill={v6.colores.fondo} />
        </Svg>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  papel: { marginBottom: ALTO },
  contenido: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 22,
    gap: 4,
    backgroundColor: v6.colores.fondo,
    boxShadow: '0 10px 24px -12px rgba(15,26,23,0.32), 0 0 2px rgba(15,26,23,0.12)',
  },
  borde: { marginTop: -1 },
});
