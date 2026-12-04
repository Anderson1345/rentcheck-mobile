import type { ViewStyle } from 'react-native';

import type { EstadoVentana } from './Ventana';

/**
 * Una ventana de una fachada o casa: el estado de la unidad (pagado = encendida en ámbar; en revisión =
 * rayada; sin reportar = apagada con aro de brasa; mora = brasa; libre = apagada) y, opcionalmente, la
 * pausa en milisegundos antes de encenderse (la bienvenida las enciende de forma escalonada a mano).
 */
export type VentanaDeFachada = EstadoVentana | { estado: EstadoVentana; retardoMs?: number };

/** Forma de una ventana de ilustración: arco arriba (radio ancho/2) y casi recta abajo (3). */
export function formaVentanaFachada(ancho: number, alto: number): ViewStyle {
  return {
    width: ancho,
    height: alto,
    borderTopLeftRadius: ancho / 2,
    borderTopRightRadius: ancho / 2,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  };
}
