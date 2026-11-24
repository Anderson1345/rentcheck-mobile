import { ErrorApi } from '../api/cliente';
import { MENSAJES_ERROR, mensajeDeError } from '../api/errores';
import { segundosParaReintentar } from './reintento';

export const MENSAJE_ASISTENTE_NO_DISPONIBLE = 'El asistente no está disponible por ahora';
/** Cuota diaria PROPIA agotada (IA_CUOTA_AGOTADA): reintentar no sirve hasta mañana. */
export const MENSAJE_ASISTENTE_LIMITE =
  'Llegaste al límite de consultas del asistente; intenta más tarde';
/** El proveedor de IA limitó el ritmo (IA_PROVEEDOR_OCUPADO): en unos segundos funciona. */
export const MENSAJE_ASISTENTE_OCUPADO =
  'El asistente está muy ocupado. Intenta de nuevo en unos segundos.';

export interface ErrorDelAsistente {
  mensaje: string;
  /** Solo si reintentar tiene sentido (proveedor ocupado): segundos de espera antes de dejar tocar el botón. */
  reintentoSegundos: number | null;
}

/**
 * Qué decirle a la persona ante un fallo del asistente, y si puede reintentar. Se decide por el CÓDIGO de la
 * API antes que por el estado HTTP (RP10-A separó "proveedor ocupado" de "cuota diaria propia", los dos 429):
 *  - 429 IA_PROVEEDOR_OCUPADO → "muy ocupado" y reintento con cuenta regresiva (`detalles.reintentar_en_segundos`,
 *    5 s si falta, tope 60 s);
 *  - 429 IA_CUOTA_AGOTADA → límite diario, sin reintento;
 *  - 429 sin código o DEMASIADAS_SOLICITUDES (límite por minuto) → "Demasiados intentos seguidos…" del diccionario;
 *  - 503 → "no está disponible por ahora";
 *  - todo lo demás, como siempre (mensaje del diccionario por código o el genérico; sin conexión y tiempo
 *    agotado conservan los suyos). Un 429 con un código que la app no conoce cae en el genérico.
 * Nunca se muestra el texto que mandó el servidor.
 */
export function describirErrorAsistente(error: unknown): ErrorDelAsistente {
  if (error instanceof ErrorApi) {
    if (error.codigo === 'IA_PROVEEDOR_OCUPADO') {
      return {
        mensaje: MENSAJE_ASISTENTE_OCUPADO,
        reintentoSegundos: segundosParaReintentar(error.detalles),
      };
    }
    if (error.codigo === 'IA_CUOTA_AGOTADA') {
      return { mensaje: MENSAJE_ASISTENTE_LIMITE, reintentoSegundos: null };
    }
    if (error.status === 429 && (error.codigo === null || error.codigo === 'DEMASIADAS_SOLICITUDES')) {
      return { mensaje: MENSAJES_ERROR.DEMASIADAS_SOLICITUDES, reintentoSegundos: null };
    }
    if (error.status === 503) {
      return { mensaje: MENSAJE_ASISTENTE_NO_DISPONIBLE, reintentoSegundos: null };
    }
  }
  return { mensaje: mensajeDeError(error), reintentoSegundos: null };
}

/** Solo el mensaje (ver `describirErrorAsistente`). */
export function mensajeDeErrorAsistente(error: unknown): string {
  return describirErrorAsistente(error).mensaje;
}
