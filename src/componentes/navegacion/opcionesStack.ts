import { v2 } from '../../tema';

/**
 * Encabezado nativo de las pilas de Expo Router con el sistema v2 «Ventanas encendidas» (RD3): fondo yeso,
 * título en Bricolage Grotesque y la flecha de volver en tinta, sin sombra.
 */
export const OPCIONES_STACK = {
  headerTintColor: v2.colores.tinta,
  headerStyle: { backgroundColor: v2.colores.yeso },
  headerTitleStyle: { fontFamily: v2.fuentes.tituloFuerte, fontSize: 19, color: v2.colores.tinta },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: v2.colores.yeso },
} as const;
