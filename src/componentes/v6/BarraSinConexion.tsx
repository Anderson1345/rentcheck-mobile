import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';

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
      <Text style={estilos.texto}>{mensaje}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: v6.colores.ambarSuave,
  },
  texto: { ...tipografiaV6.etiqueta, color: v6.colores.tinta },
});
