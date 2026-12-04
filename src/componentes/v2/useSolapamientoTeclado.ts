import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type KeyboardEvent, Platform, type ViewInstance } from 'react-native';

/**
 * Cuánto tapa el teclado la parte baja de un contenedor: la distancia entre el borde inferior del
 * contenedor y el borde superior del teclado (0 sin teclado o si el contenedor ya termina arriba de él).
 */
export function calcularSolapamiento(bordeInferior: number, techoTeclado: number | null): number {
  if (techoTeclado === null) return 0;
  return Math.max(0, Math.round(bordeInferior - techoTeclado));
}

/**
 * Hace que lo de abajo de una pantalla (el compositor del asistente) quede pegado encima del teclado en
 * Android y en iOS, sin adivinar el comportamiento del sistema: se MIDE cuánto tapa el teclado al
 * contenedor. Si Android ya redimensionó la ventana (adjustResize), el contenedor termina justo donde empieza
 * el teclado y el solapamiento es 0 (no se aplica el relleno dos veces: ese era el error que dejaba la caja
 * de texto en media pantalla); si el sistema no la redimensiona (borde a borde) o es iOS, el solapamiento es
 * la altura del teclado y se aplica como relleno inferior.
 *
 * Uso: `<View ref={ref} onLayout={alMedir} collapsable={false} style={{ paddingBottom: solapamiento }}>`.
 */
export function useSolapamientoTeclado() {
  const ref = useRef<ViewInstance>(null);
  const techo = useRef<number | null>(null);
  const [solapamiento, setSolapamiento] = useState(0);

  const medir = useCallback(() => {
    const vista = ref.current;
    if (techo.current === null || vista === null) {
      setSolapamiento(0);
      return;
    }
    vista.measureInWindow((_x, y, _ancho, alto) => {
      setSolapamiento(calcularSolapamiento(y + alto, techo.current));
    });
  }, []);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const alMostrar = (e: KeyboardEvent) => {
      techo.current = e.endCoordinates.screenY;
      medir();
    };
    const alOcultar = () => {
      techo.current = null;
      setSolapamiento(0);
    };
    const suscripciones = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', alMostrar),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', alOcultar),
      ...(ios ? [Keyboard.addListener('keyboardWillChangeFrame', alMostrar)] : []),
    ];
    return () => suscripciones.forEach((s) => s.remove());
  }, [medir]);

  return { ref, solapamiento, alMedir: medir };
}
