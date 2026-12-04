import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { v2 } from '../tema';

interface Props {
  children: ReactNode;
  /** Relleno interior; las listas usan 'ninguno' y dejan el relleno a cada fila. */
  relleno?: 'ninguno' | 'normal';
  style?: StyleProp<ViewStyle>;
}

/**
 * Bloque de contenido del sistema v2 (RD3): sin tarjeta, sin sombra ni fondo; solo líneas finas arriba y
 * abajo que lo separan del resto (principio «sin tarjetas»).
 */
export function Superficie({ children, relleno = 'normal', style }: Props) {
  return (
    <View style={[estilos.base, relleno === 'normal' && estilos.relleno, style]}>{children}</View>
  );
}

const estilos = StyleSheet.create({
  base: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v2.colores.linea,
  },
  relleno: { paddingVertical: 14 },
});
