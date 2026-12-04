import { useState } from 'react';

import type { FaseAccion } from './useAccionContrato';

/**
 * Número que sube cada vez que una acción vuelve a «inactivo» (el servidor no la aplicó): se pasa como
 * `reinicio` a MantenerParaConfirmar para que el botón vuelva al inicio y se pueda intentar de nuevo.
 */
export function useReinicioMantener(fase: FaseAccion): number {
  const [vista, setVista] = useState(fase);
  const [reinicio, setReinicio] = useState(0);
  if (vista !== fase) {
    setVista(fase);
    if (fase === 'inactivo') setReinicio((n) => n + 1);
  }
  return reinicio;
}
