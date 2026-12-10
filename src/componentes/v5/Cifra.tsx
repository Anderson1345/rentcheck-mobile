import { Text, type TextProps } from 'react-native';

import { tipografiaV5, v2, v5 } from '../../tema';
import { limitar } from './limitar';

interface Props extends TextProps {
  /** 13–24. */
  tamano?: number;
  /** Peso 600 (montos); si no, 500 (fechas y numeración). */
  fuerte?: boolean;
  color?: string;
}

/** Montos, fechas y numeración en Plex Mono con cifras de ancho fijo, para que alineen en columna. */
export function Cifra({
  tamano = tipografiaV5.cifra.fontSize,
  fuerte = false,
  color = v5.colores.tinta,
  style,
  ...resto
}: Props) {
  return (
    <Text
      {...resto}
      style={[
        tipografiaV5.cifra,
        { fontSize: limitar(tamano, 13, 24), color },
        fuerte && { fontFamily: v2.fuentes.monoFuerte },
        style,
      ]}
    />
  );
}
