import { ErrorApi } from '../api/cliente';
import { mensajeDeError } from '../api/errores';

export const MENSAJE_ASISTENTE_NO_DISPONIBLE = 'El asistente no está disponible por ahora';
export const MENSAJE_ASISTENTE_LIMITE =
  'Llegaste al límite de consultas del asistente; intenta más tarde';

/**
 * Mensaje en español para un fallo del asistente. Se decide por el estado HTTP (el servidor usa 503 para
 * IA apagada o proveedor caído y 429 para la cuota diaria o el límite por minuto, con o sin código
 * propio). 400 ROL_REQUERIDO no debería ocurrir (la app manda el rol cuando corresponde) y cae en el
 * mensaje genérico, igual que cualquier otro error; sin conexión y tiempo agotado conservan los suyos.
 * Nunca se muestra el texto que mandó el servidor.
 */
export function mensajeDeErrorAsistente(error: unknown): string {
  if (error instanceof ErrorApi) {
    if (error.status === 503) return MENSAJE_ASISTENTE_NO_DISPONIBLE;
    if (error.status === 429) return MENSAJE_ASISTENTE_LIMITE;
  }
  return mensajeDeError(error);
}
