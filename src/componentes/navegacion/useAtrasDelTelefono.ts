import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

/** El atrás del teléfono hace lo mismo que «Volver» cuando una pantalla tiene varios momentos. */
export function useAtrasDelTelefono(alTocar: () => void): void {
  const actual = useRef(alTocar);
  useEffect(() => {
    actual.current = alTocar;
  });
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      actual.current();
      return true;
    });
    return () => suscripcion.remove();
  }, []);
}
