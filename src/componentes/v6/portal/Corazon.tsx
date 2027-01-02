import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { v6 } from '../../../tema';
import { Icono } from '../Icono';

interface Props {
  guardado: boolean;
  onPress: () => void;
  /** De qué lugar («Apartamento de 2 habitaciones»): en una lista hay un corazón por cada uno. */
  que: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Guardar un anuncio o quitarlo, encima de su foto. */
export function Corazon({ guardado, onPress, que, style, testID = 'corazon' }: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${guardado ? 'Quitar de guardados' : 'Guardar'}: ${que}`}
      accessibilityState={{ selected: guardado }}
      onPress={onPress}
      style={({ pressed }) => [estilos.circulo, pressed && estilos.presionado, style]}
    >
      <Icono
        nombre={guardado ? 'corazonLleno' : 'corazon'}
        tamano={28}
        color={guardado ? v6.colores.rojo : v6.colores.tinta}
      />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  circulo: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v6.colores.fondo,
  },
  presionado: { opacity: 0.6 },
});
