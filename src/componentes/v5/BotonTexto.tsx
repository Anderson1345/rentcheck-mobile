import type { StyleProp, ViewStyle } from 'react-native';

import { Enlace, Pildora } from '../v6/Acciones';
import type { NombreIconoV5 } from './iconos/IconoV5';

interface Props {
  titulo: string;
  onPress: () => void;
  icono?: NombreIconoV5;
  /** El icono va después del texto («Ver pagos →»). */
  iconoAlFinal?: boolean;
  color?: string;
  deshabilitado?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Acción de texto: un enlace subrayado (o la píldora de «Volver»). Los íconos ya solo van dentro de botones. */
export function BotonTexto({ icono, iconoAlFinal: _, color, style, ...resto }: Props) {
  if (icono === 'atras') return <Pildora {...resto} icono="atras" style={[{ alignSelf: 'flex-start' }, style]} />;
  return <Enlace {...resto} alInicio color={color} style={style} />;
}
