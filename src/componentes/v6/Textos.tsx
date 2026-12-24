// Los textos de la v6. Cada uno fija letra, tamaño y color; el resto se pasa por `style`.
import { Text, type TextProps } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';

interface Props extends TextProps {
  color?: string;
}

/** Título de un grupo («Hoy te toca»): encabezado para el lector de pantalla. */
export function Seccion({ color = v6.colores.tinta, style, ...resto }: Props) {
  return <Text accessibilityRole="header" {...resto} style={[tipografiaV6.seccion, { color }, style]} />;
}

export function Cuerpo({ color = v6.colores.tinta, style, ...resto }: Props) {
  return <Text {...resto} style={[tipografiaV6.cuerpo, { color }, style]} />;
}

export function Apoyo({ color = v6.colores.apoyo, style, ...resto }: Props) {
  return <Text {...resto} style={[tipografiaV6.apoyo, { color }, style]} />;
}

/** Una cifra de plata grande: nunca se parte en dos líneas; si no cabe, se achica (hasta 0,7). */
export function Monto({ color = v6.colores.tinta, style, ...resto }: Props) {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      maxFontSizeMultiplier={1.3}
      {...resto}
      style={[tipografiaV6.cifra, { color }, style]}
    />
  );
}
