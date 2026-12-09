import { Text, type TextProps } from 'react-native';

import { tipografiaV5, v5 } from '../../tema';
import { limitar } from './limitar';

interface Props extends TextProps {
  /** `pantalla`: la frase o cifra dominante (28–46). `seccion`: título de un grupo (20–26). */
  nivel?: 'pantalla' | 'seccion';
  tamano?: number;
  color?: string;
}

export function Titular({
  nivel = 'pantalla',
  tamano,
  color = v5.colores.tinta,
  style,
  ...resto
}: Props) {
  const seccion = nivel === 'seccion';
  const base = seccion ? tipografiaV5.tituloSeccion : tipografiaV5.titular;
  const cuerpo = limitar(tamano ?? base.fontSize, seccion ? 20 : 28, seccion ? 26 : 46);
  return (
    <Text
      accessibilityRole="header"
      {...resto}
      style={[base, { fontSize: cuerpo, lineHeight: Math.round(cuerpo * 1.12), color }, style]}
    />
  );
}
