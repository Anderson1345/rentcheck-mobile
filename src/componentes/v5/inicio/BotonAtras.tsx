import { Pressable, StyleSheet } from 'react-native';

import { v5 } from '../../../tema';
import { IconoV5 } from '../iconos/IconoV5';

/** El «atrás» de las pantallas v5 sin cabecera nativa. */
export function BotonAtras({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Volver"
      onPress={onPress}
      style={estilos.boton}
    >
      <IconoV5 nombre="atras" grosor={2.2} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    alignSelf: 'flex-start',
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    borderRadius: 16,
    backgroundColor: v5.colores.segmentoFondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
