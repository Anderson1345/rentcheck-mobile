import { useEffect, useState } from 'react';

import { type BorradorGuardado, leerBorrador, suscribirBorrador } from '../../../contratos/borrador';
import { useSesion } from '../../../sesion/SesionProvider';

/**
 * El borrador del arrendador de la sesión: `undefined` mientras se lee, `null` si no hay. Sin sesión de
 * arrendador no se toca el llavero.
 */
export function useBorradorContrato() {
  const { usuario, estado } = useSesion();
  const arrendadorId = estado === 'arrendador' ? usuario?.id : undefined;
  const [leido, setLeido] = useState<{ id: string; borrador: BorradorGuardado | null } | null>(null);

  useEffect(() => {
    if (!arrendadorId) return undefined;
    let vivo = true;
    const leer = () =>
      void leerBorrador(arrendadorId).then((borrador) => {
        if (vivo) setLeido({ id: arrendadorId, borrador });
      });
    leer();
    const baja = suscribirBorrador(leer);
    return () => {
      vivo = false;
      baja();
    };
  }, [arrendadorId]);

  const borrador = !arrendadorId ? null : leido?.id === arrendadorId ? leido.borrador : undefined;
  return { borrador, arrendadorId };
}
