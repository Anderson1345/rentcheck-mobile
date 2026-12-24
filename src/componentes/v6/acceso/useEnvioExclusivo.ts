import { useRef } from 'react';

/** También protege los envíos desde el teclado, antes de que se actualice isSubmitting. */
export function useEnvioExclusivo(enviar: () => Promise<void>) {
  const ocupado = useRef(false);
  return async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    try {
      await enviar();
    } finally {
      ocupado.current = false;
    }
  };
}
