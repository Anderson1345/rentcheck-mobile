// Ayudas de las vistas previas de incremento y prórroga (P1-A2, B-90).
import { useEffect, useState } from 'react';

/** Lo que se espera después de la última tecla antes de pedir la vista previa de un valor escrito. */
export const RETRASO_VISTA_PREVIA_MS = 400;

/**
 * El valor con retraso: cambia `ms` milisegundos después del último cambio de `valor`, para no pedir al
 * servidor en cada tecla. `esperando` es true mientras el valor retrasado no alcanza al actual. Con
 * `ms` en 0 (una opción que no se escribe) no hay espera.
 */
export function useValorConRetraso<T>(valor: T, ms: number): { valor: T; esperando: boolean } {
  const [retrasado, setRetrasado] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setRetrasado(valor), Math.max(ms, 0));
    return () => clearTimeout(temporizador);
  }, [valor, ms]);
  if (ms <= 0) return { valor, esperando: false };
  return { valor: retrasado, esperando: !Object.is(retrasado, valor) };
}
