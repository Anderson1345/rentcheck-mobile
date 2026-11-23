import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../../api/cliente';
import {
  MENSAJE_GENERICO,
  MENSAJE_SIN_CONEXION,
  MENSAJE_TIMEOUT,
  MENSAJES_ERROR,
} from '../../api/errores';
import {
  MENSAJE_ASISTENTE_LIMITE,
  MENSAJE_ASISTENTE_NO_DISPONIBLE,
  mensajeDeErrorAsistente,
} from '../errores';

const api = (status: number, codigo: string | null) =>
  new ErrorApi({ status, codigo, mensaje: 'texto del servidor que no se muestra' });

describe('mensajeDeErrorAsistente', () => {
  it('503 (IA apagada o proveedor caído) → "El asistente no está disponible por ahora"', () => {
    expect(mensajeDeErrorAsistente(api(503, 'IA_NO_DISPONIBLE'))).toBe(
      'El asistente no está disponible por ahora',
    );
    expect(MENSAJE_ASISTENTE_NO_DISPONIBLE).toBe('El asistente no está disponible por ahora');
    // También sin código propio.
    expect(mensajeDeErrorAsistente(api(503, null))).toBe(MENSAJE_ASISTENTE_NO_DISPONIBLE);
  });

  it('429 (cuota agotada o límite por minuto) → mensaje de límite de consultas', () => {
    const esperado = 'Llegaste al límite de consultas del asistente; intenta más tarde';
    expect(mensajeDeErrorAsistente(api(429, 'IA_CUOTA_AGOTADA'))).toBe(esperado);
    expect(mensajeDeErrorAsistente(api(429, 'DEMASIADAS_SOLICITUDES'))).toBe(esperado);
    expect(mensajeDeErrorAsistente(api(429, null))).toBe(esperado);
    expect(MENSAJE_ASISTENTE_LIMITE).toBe(esperado);
  });

  it('400 ROL_REQUERIDO (no debería ocurrir) → mensaje genérico, no uno específico', () => {
    expect(mensajeDeErrorAsistente(api(400, 'ROL_REQUERIDO'))).toBe(MENSAJE_GENERICO);
  });

  it('otros errores de la API → el mensaje de siempre para su código, o el genérico si no hay uno', () => {
    // Códigos que el diccionario común ya conoce (regla de AGENTS: mostrar según error.codigo).
    expect(mensajeDeErrorAsistente(api(400, 'VALIDACION'))).toBe(MENSAJES_ERROR.VALIDACION);
    expect(mensajeDeErrorAsistente(api(403, 'PROHIBIDO'))).toBe(MENSAJES_ERROR.PROHIBIDO);
    // Sin código o con uno desconocido: genérico.
    expect(mensajeDeErrorAsistente(api(500, null))).toBe(MENSAJE_GENERICO);
    expect(mensajeDeErrorAsistente(api(500, 'CODIGO_NUEVO'))).toBe(MENSAJE_GENERICO);
    expect(mensajeDeErrorAsistente(new Error('algo raro'))).toBe(MENSAJE_GENERICO);
    expect(mensajeDeErrorAsistente('texto')).toBe(MENSAJE_GENERICO);
  });

  it('sin conexión y tiempo agotado usan los mensajes de siempre', () => {
    expect(mensajeDeErrorAsistente(new ErrorSinConexion())).toBe(MENSAJE_SIN_CONEXION);
    expect(mensajeDeErrorAsistente(new ErrorTimeout())).toBe(MENSAJE_TIMEOUT);
  });

  it('nunca muestra el texto que mandó el servidor', () => {
    expect(mensajeDeErrorAsistente(api(503, 'IA_NO_DISPONIBLE'))).not.toContain('servidor que no');
  });
});
