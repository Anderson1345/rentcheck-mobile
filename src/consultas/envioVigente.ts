// El error de un envío, mientras siga teniendo sentido.
import { useState } from 'react';

import { pudoLlegar } from '../api/cliente';
import type { useEnvio } from './useEnvio';

type ConError = Pick<ReturnType<typeof useEnvio>, 'error' | 'falla'>;

/**
 * Si se perdió la respuesta pero lo que se mira ya cambió (`como`: su estado, su versión), sí quedó: pedir que se repita
 * confunde. Un «no» del servidor se sigue diciendo siempre.
 */
export function useErrorVigente(envio: ConError, como: string | number | null): string | null {
  const [antes, setAntes] = useState({ falla: envio.falla, como });
  if (antes.falla !== envio.falla) setAntes({ falla: envio.falla, como });
  return pudoLlegar(envio.falla) && antes.falla === envio.falla && antes.como !== como ? null : envio.error;
}
