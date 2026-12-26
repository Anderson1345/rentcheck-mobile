import { Image } from 'expo-image';
import { type DimensionValue, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { v6 } from '../../tema';
import { DIBUJOS, type NombreDibujo } from './dibujos';

interface Props {
  nombre: NombreDibujo;
  /** Ancho de la caja (y alto, si no se dice otro); el dibujo se ajusta adentro sin deformarse. */
  tamano?: DimensionValue;
  alto?: DimensionValue;
  style?: StyleProp<ViewStyle>;
}

/** Un objeto en volumen (pagos, contrato, arreglos), sin color detrás. Es decorativo: el lector de pantalla lo salta. */
export function Dibujo({ nombre, tamano = v6.medidas.imagenFila, alto, style }: Props) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        estilos.caja,
        { width: tamano, height: alto ?? (tamano === v6.medidas.imagenFila ? ALTO_EN_FILA : tamano) },
        style,
      ]}
    >
      <Image source={DIBUJOS[nombre]} contentFit="contain" style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** En una fila la figura es un poco más ancha que alta. */
const ALTO_EN_FILA = 62;

const estilos = StyleSheet.create({ caja: { flexShrink: 0 } });
