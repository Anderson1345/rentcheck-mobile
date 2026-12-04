import type { TextProps } from 'react-native';

import { v2 } from '../../tema';
import { TextoV2 } from './TextoV2';

interface Props extends Omit<TextProps, 'children'> {
  children: string;
  color?: string;
}

/** Título de grupo: mono, mayúsculas, 11 px, espaciado 1,2 (p. ej. «Requiere tu acción · 3»). */
export function EtiquetaGrupo({ children, color = v2.colores.textoTer, ...resto }: Props) {
  return (
    <TextoV2
      accessibilityRole="header"
      {...resto}
      variante="etiquetaGrupo"
      mayusculas
      color={color}
    >
      {children}
    </TextoV2>
  );
}
