import { useCallback, useRef } from 'react';

import type { ArchivoFoto } from '../api/inmuebles';
import { type Comprobante, prepararFoto } from './comprobante';

/** Reduce la foto una sola vez: al reintentar va la misma, porque el servidor compara los bytes junto con la clave. */
export function useFotoLista(): (archivo: ArchivoFoto) => Promise<Comprobante> {
  const ultima = useRef<{ de: ArchivoFoto; lista: Comprobante } | null>(null);
  return useCallback(async (archivo) => {
    if (ultima.current?.de !== archivo) {
      ultima.current = { de: archivo, lista: await prepararFoto(archivo) };
    }
    return ultima.current.lista;
  }, []);
}
