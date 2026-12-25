import { useEffect, useState } from 'react';

import { useSesion } from '../sesion/SesionProvider';
import {
  type BorradorExistente,
  leerBorradorExistente,
  suscribirBorradorExistente,
} from './borrador';

/** `undefined` mientras se lee, `null` si no hay. Sin sesión de arrendador no se toca el llavero. */
export function useBorradorExistente() {
  const { usuario, estado } = useSesion();
  const arrendadorId = estado === 'arrendador' ? usuario?.id : undefined;
  const [leido, setLeido] = useState<{ id: string; borrador: BorradorExistente | null } | null>(
    null,
  );

  useEffect(() => {
    if (!arrendadorId) return undefined;
    let vivo = true;
    const leer = () =>
      void leerBorradorExistente(arrendadorId).then((borrador) => {
        if (vivo) setLeido({ id: arrendadorId, borrador });
      });
    leer();
    const baja = suscribirBorradorExistente(leer);
    return () => {
      vivo = false;
      baja();
    };
  }, [arrendadorId]);

  const borrador = !arrendadorId ? null : leido?.id === arrendadorId ? leido.borrador : undefined;
  return { borrador, arrendadorId };
}
