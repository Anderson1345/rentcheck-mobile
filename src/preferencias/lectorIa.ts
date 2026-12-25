// «Leer comprobantes con IA» (decisión 7 del LEEME v5): se guarda solo en el teléfono (secure-store) y
// por defecto es sí. Es el valor inicial de la casilla «Escribir los datos yo» de Reportar pago. Un
// llavero que no responde nunca rompe la app: se lee «sí».

import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';

export const CLAVE_LECTOR_IA = 'pref_lector_ia';

export async function leerLectorIa(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(CLAVE_LECTOR_IA)) !== 'no';
  } catch {
    return true;
  }
}

/** false si no se pudo guardar. */
export async function guardarLectorIa(activo: boolean): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(CLAVE_LECTOR_IA, activo ? 'si' : 'no');
    return true;
  } catch {
    return false;
  }
}

/** Al cerrar la cuenta. */
export const olvidarLectorIa = () => SecureStore.deleteItemAsync(CLAVE_LECTOR_IA);

/** La preferencia en pantalla. `activo` es null mientras se lee. */
export function useLectorIa() {
  const [activo, setActivo] = useState<boolean | null>(null);

  useEffect(() => {
    let vivo = true;
    void leerLectorIa().then((valor) => {
      // Lo que la persona haya cambiado mientras se leía manda sobre lo guardado.
      if (vivo) setActivo((actual) => actual ?? valor);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const cambiar = useCallback((valor: boolean) => {
    setActivo(valor);
    void guardarLectorIa(valor);
  }, []);

  return { activo, cambiar };
}
