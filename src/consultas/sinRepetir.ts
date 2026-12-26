// Crear algo que el servidor no sabe reconocer si le llega dos veces (un inmueble, una unidad). Si la respuesta se perdió, se
// busca antes de crearlo otra vez: si ya quedó, se sigue con ese.
import { useRef } from 'react';

import { ErrorApi, pudoLlegar } from '../api/cliente';

export function useSinRepetir<T>() {
  const enDuda = useRef(false);
  return async function crearUnaVez(
    crear: () => Promise<T>,
    /** Lo que se acaba de mandar, si ya está; undefined si no. */
    buscar: () => Promise<T | undefined>,
  ): Promise<T> {
    if (enDuda.current) {
      // Si no contesta, tampoco se crea.
      const ya = await buscar();
      if (ya) return ya;
    }
    try {
      return await crear();
    } catch (falla) {
      if (!pudoLlegar(falla)) throw falla;
      enDuda.current = true;
      const ya = await buscar().catch(() => undefined);
      if (ya) return ya;
      throw falla;
    }
  };
}

/** Borrar algo: si la respuesta se perdió y ahora no aparece, es que ya se había borrado. */
export function useBorrarUnaVez() {
  const enDuda = useRef(false);
  return async function borrarUnaVez(borrar: () => Promise<unknown>): Promise<void> {
    try {
      await borrar();
    } catch (falla) {
      if (pudoLlegar(falla)) enDuda.current = true;
      else if (enDuda.current && falla instanceof ErrorApi && falla.status === 404) return;
      throw falla;
    }
  };
}
