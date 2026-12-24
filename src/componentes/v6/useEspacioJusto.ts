import { useWindowDimensions } from 'react-native';

/**
 * Con letra grande o en un teléfono angosto, tres cosas en fila parten las palabras («septiem-bre»). Las piezas que
 * van en columnas usan esto para poner menos por fila (LEEME §9).
 */
export function useEspacioJusto(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return fontScale > 1.1 || width < 350;
}
