import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Como `useReducirMovimiento` (v2), pero devuelve `null` mientras no se sabe la preferencia. Lo usan las
 * animaciones que arrancan al montarse (el sello, la fachada de Conectando): así quien pidió «reducir
 * movimiento» no alcanza a verlas empezar.
 */
export function usePreferenciaMovimiento(): boolean | null {
  const [reducir, setReducir] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    const fijar = (valor: boolean) => {
      if (vivo) setReducir(valor);
    };
    Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .then((activo) => fijar(activo === true))
      .catch(() => fijar(false));
    const suscripcion = AccessibilityInfo.addEventListener?.('reduceMotionChanged', fijar);
    return () => {
      vivo = false;
      suscripcion?.remove?.();
    };
  }, []);
  return reducir;
}
