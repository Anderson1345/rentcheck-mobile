// Crear la cuenta con mala señal: si la respuesta se perdió, la cuenta pudo quedar creada. Al tocar otra vez, el servidor
// dice que ese correo o ese código ya no sirven (y no puede decir por qué), así que se entra con lo que se acaba de escribir.
import { useRef } from 'react';

import type { RespuestaRequiereVerificacion } from '../api/auth';
import { ErrorApi, pudoLlegar } from '../api/cliente';
import { esCodigo } from '../api/errores';

/** Lo que responde el servidor cuando eso mismo ya se usó. */
const yaSeUso = (falla: unknown) =>
  falla instanceof ErrorApi &&
  (falla.status === 404 || falla.status === 409) &&
  !esCodigo(falla, 'POLITICA_DESACTUALIZADA');

export function useCrearCuenta() {
  /** Un intento de antes se quedó sin respuesta. */
  const enDuda = useRef(false);
  return async function crear<C, E extends object>(
    registrar: () => Promise<C>,
    entrar: () => Promise<E>,
    correo: string,
  ): Promise<C | E | RespuestaRequiereVerificacion> {
    try {
      return await registrar();
    } catch (falla) {
      if (pudoLlegar(falla)) enDuda.current = true;
      else if (enDuda.current && yaSeUso(falla)) {
        try {
          return await entrar();
        } catch (alEntrar) {
          if (esCodigo(alEntrar, 'CORREO_NO_VERIFICADO')) return { requiere_verificacion: true, correo };
        }
      }
      throw falla;
    }
  };
}
