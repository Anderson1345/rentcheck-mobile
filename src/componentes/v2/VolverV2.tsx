import { Pressable, StyleSheet } from 'react-native';

import { v2 } from '../../tema';
import { TextoV2 } from './TextoV2';

interface Props {
  /** A dónde vuelve: «Panel», «Pagos». */
  titulo: string;
  onPress: () => void;
  /** Sobre fondo tinta (el visor del comprobante). */
  claro?: boolean;
  testID?: string;
}

/** «← Panel»: el enlace de volver de las pantallas v2, con área táctil de al menos 44 px. */
export function VolverV2({ titulo, onPress, claro = false, testID = 'volver' }: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Volver a ${titulo}`}
      onPress={onPress}
      hitSlop={6}
      style={estilos.boton}
    >
      <TextoV2 variante="enlace" color={claro ? v2.colores.yeso : v2.colores.tinta}>
        {`← ${titulo}`}
      </TextoV2>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    minHeight: v2.medidas.areaTactilMinima,
    alignSelf: 'flex-start',
    justifyContent: 'center',
  },
});
