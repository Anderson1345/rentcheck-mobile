import { useEffect, useState } from 'react';

const CADA_MS = 30_000;
/** La hora, puesta al día mientras se mira: «No vino» sale apenas pasa la visita y un horario que ya pasó deja de ofrecerse. */
export function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), CADA_MS);
    return () => clearInterval(reloj);
  }, []);
  return ahora;
}
