import { StyleSheet, Text, type TextProps } from 'react-native';

import { cifras as estiloCifras, tipografiaV2, v2 } from '../../tema';

export type VarianteTextoV2 = keyof typeof tipografiaV2;

interface Props extends TextProps {
  variante?: VarianteTextoV2;
  color?: string;
  /** Cifras de ancho fijo (montos, fechas, contadores). */
  cifras?: boolean;
  /** Mayúsculas visuales (etiquetas de grupo): el texto que se lee y se prueba no cambia. */
  mayusculas?: boolean;
}

/**
 * Texto del sistema v2: Bricolage Grotesque para títulos y cifras, IBM Plex Mono para etiquetas de
 * grupo y Manrope para el cuerpo (ver `tipografiaV2`). El peso va en la familia, no en `fontWeight`.
 */
export function TextoV2({
  variante = 'cuerpo',
  color = v2.colores.tinta,
  cifras = false,
  mayusculas = false,
  style,
  ...resto
}: Props) {
  return (
    <Text
      {...resto}
      style={[
        tipografiaV2[variante],
        { color },
        cifras && estiloCifras,
        mayusculas && estilos.mayusculas,
        style,
      ]}
    />
  );
}

const estilos = StyleSheet.create({
  mayusculas: { textTransform: 'uppercase' },
});
