import { v6 } from '../../tema';
import { useReducirMovimiento } from '../v6/useReducirMovimiento';

/** Pilas de Expo Router: sin cabecera nativa (cada pantalla dibuja la suya, con «Volver») y fondo blanco. */
const OPCIONES_STACK = {
  headerShown: false,
  contentStyle: { backgroundColor: v6.colores.fondo },
} as const;

/** Con «reducir movimiento» las pantallas cambian sin deslizarse. */
export function useOpcionesStack() {
  const reducir = useReducirMovimiento();
  return reducir ? ({ ...OPCIONES_STACK, animation: 'none' } as const) : OPCIONES_STACK;
}
