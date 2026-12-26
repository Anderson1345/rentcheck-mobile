// Una lista larga por partes: las primeras filas se pintan de una vez y las demás van entrando solas, sin botón y sin que la
// pantalla se quede quieta mientras se arman. Buscar o filtrar sigue siendo sobre todas.
import { type ReactNode, useEffect, useState } from 'react';

const TANDA = 12;
const PAUSA_MS = 40;

export function PorTandas<T>({
  filas,
  children,
}: {
  filas: readonly T[];
  children: (aLaVista: readonly T[]) => ReactNode;
}) {
  const [cuantas, setCuantas] = useState(TANDA);
  const faltan = filas.length > cuantas;
  useEffect(() => {
    if (!faltan) return undefined;
    const reloj = setTimeout(() => setCuantas((n) => n + TANDA), PAUSA_MS);
    return () => clearTimeout(reloj);
  }, [faltan, cuantas]);
  return <>{children(faltan ? filas.slice(0, cuantas) : filas)}</>;
}
