import { Text } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';

/** Lo que respondió el servidor al entrar, o por qué hay que volver a hacerlo. Lo lee el lector de pantalla. */
export function AvisoIngreso({ mensaje, tono = 'error' }: { mensaje: string; tono?: 'info' | 'error' }) {
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID={`aviso-acceso-${tono}`}
      style={[tipografiaV6.etiqueta, { color: tono === 'error' ? v6.colores.rojo : v6.colores.tinta }]}
    >
      {mensaje}
    </Text>
  );
}
