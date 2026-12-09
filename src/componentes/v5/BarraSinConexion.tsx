import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { IconoV5 } from './iconos/IconoV5';

interface Props {
  /** Solo promete lo que la pantalla de verdad hace (p. ej. no digas «en cola» si no hay cola). */
  mensaje?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Barra fina de «sin conexión». */
export function BarraSinConexion({
  mensaje = 'Sin conexión. Revisa tu señal.',
  style,
  testID,
}: Props) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[estilos.barra, style]}
    >
      <IconoV5 nombre="sinSenal" tamano={20} color={v5.colores.ambar} />
      <Text style={estilos.texto}>{mensaje}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: v5.colores.sinConexionFondo,
  },
  texto: {
    flex: 1,
    fontFamily: fuentes.seminegrita,
    fontSize: 14,
    lineHeight: 19,
    color: v5.colores.crema,
  },
});
