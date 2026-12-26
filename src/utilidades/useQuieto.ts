import { useEffect, useState } from 'react';

/** El valor cuando se deja de escribir: para no preguntarle al servidor por cada tecla. */
export function useQuieto<T>(valor: T, espera = 400): T {
  const [quieto, setQuieto] = useState(valor);
  useEffect(() => {
    const reloj = setTimeout(() => setQuieto(valor), espera);
    return () => clearTimeout(reloj);
  }, [valor, espera]);
  return quieto;
}
