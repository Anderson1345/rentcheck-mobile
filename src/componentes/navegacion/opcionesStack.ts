import { v6 } from '../../tema';

/** Pilas de Expo Router: sin cabecera nativa (cada pantalla dibuja la suya, con «Volver») y fondo blanco. */
export const OPCIONES_STACK = {
  headerShown: false,
  contentStyle: { backgroundColor: v6.colores.fondo },
} as const;
