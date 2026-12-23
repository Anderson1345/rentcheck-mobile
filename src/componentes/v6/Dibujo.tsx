import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { v6 } from '../../tema';
import { DIBUJOS, type NombreDibujo } from './dibujos';

interface Props {
  nombre: NombreDibujo;
  /** Alto y ancho de la caja; el dibujo se ajusta adentro sin deformarse. */
  tamano?: number;
  style?: StyleProp<ViewStyle>;
}

/** Un objeto en volumen (pagos, contrato, arreglos). Es decorativo: el lector de pantalla lo salta. */
export function Dibujo({ nombre, tamano = v6.medidas.imagenFila, style }: Props) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.caja, { width: tamano, height: tamano }, style]}
    >
      <Image source={DIBUJOS[nombre]} contentFit="contain" style={StyleSheet.absoluteFill} />
    </View>
  );
}

const estilos = StyleSheet.create({ caja: { flexShrink: 0 } });
