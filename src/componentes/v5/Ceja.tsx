import { Text, type TextProps } from 'react-native';

import { tipografiaV5, v5 } from '../../tema';

interface Props extends TextProps {
  /** Sobre fondo tinta. */
  sobreTinta?: boolean;
  color?: string;
}

/**
 * La línea pequeña en Plex Mono que va encima del titular y encabeza los grupos. Las mayúsculas son
 * visuales: el texto que se lee en voz alta (y que se prueba) no cambia.
 */
export function Ceja({ sobreTinta = false, color, style, ...resto }: Props) {
  const tono = color ?? (sobreTinta ? v5.colores.navTexto : v5.colores.textoTer);
  return <Text {...resto} style={[tipografiaV5.ceja, { color: tono }, style]} />;
}
