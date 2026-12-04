import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * true si la persona pidió "reducir movimiento" en el sistema. Las animaciones decorativas (ventanas
 * que se encienden, filas que entran, la llave que invita) se omiten; los gestos que confirman algo
 * (deslizar, mantener) siguen funcionando igual, solo sin transiciones.
 */
export function useReducirMovimiento(): boolean {
  const [reducir, setReducir] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((activo) => {
        if (vivo) setReducir(activo);
      })
      .catch(() => undefined);
    const suscripcion = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReducir);
    return () => {
      vivo = false;
      suscripcion?.remove?.();
    };
  }, []);
  return reducir;
}
