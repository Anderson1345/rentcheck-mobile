import { Text } from 'react-native';
import { fuentes, v5 } from '@/tema';

export function AvisoIngreso({ mensaje, tono = 'error' }: { mensaje: string; tono?: 'info' | 'error' }) {
  return <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
    testID={`aviso-acceso-${tono}`}
    style={{ fontFamily: fuentes.media, fontSize: 16, lineHeight: 22,
      color: tono === 'error' ? v5.colores.ladrilloTexto : v5.colores.tinta }}>
    {mensaje}
  </Text>;
}
