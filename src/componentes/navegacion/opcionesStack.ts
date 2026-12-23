import { v5 } from '../../tema';

/** Pilas de Expo Router: sin cabecera nativa (cada pantalla v5 dibuja la suya, con «Volver») y fondo crema. */
export const OPCIONES_STACK = {
  headerShown: false,
  contentStyle: { backgroundColor: v5.colores.crema },
} as const;
