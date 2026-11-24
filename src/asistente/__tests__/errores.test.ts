import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../../api/cliente';
import {
  MENSAJE_GENERICO,
  MENSAJE_SIN_CONEXION,
  MENSAJE_TIMEOUT,
  MENSAJES_ERROR,
} from '../../api/errores';
import {
  describirErrorAsistente,
  MENSAJE_ASISTENTE_LIMITE,
  MENSAJE_ASISTENTE_NO_DISPONIBLE,
  MENSAJE_ASISTENTE_OCUPADO,
  mensajeDeErrorAsistente,
} from '../errores';

const api = (status: number, codigo: string | null, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje: 'texto del servidor que no se muestra', detalles });

describe('mensajeDeErrorAsistente: por código antes que por estado', () => {
  it('429 IA_PROVEEDOR_OCUPADO → "El asistente está muy ocupado. Intenta de nuevo en unos segundos."', () => {
    const esperado = 'El asistente está muy ocupado. Intenta de nuevo en unos segundos.';
    expect(mensajeDeErrorAsistente(api(429, 'IA_PROVEEDOR_OCUPADO'))).toBe(esperado);
    expect(MENSAJE_ASISTENTE_OCUPADO).toBe(esperado);
  });

  it('429 IA_CUOTA_AGOTADA (cuota diaria propia) → el mensaje de límite diario de siempre', () => {
    const esperado = 'Llegaste al límite de consultas del asistente; intenta más tarde';
    expect(mensajeDeErrorAsistente(api(429, 'IA_CUOTA_AGOTADA'))).toBe(esperado);
    expect(MENSAJE_ASISTENTE_LIMITE).toBe(esperado);
  });

  it('el proveedor ocupado NUNCA se muestra como límite diario (y al revés)', () => {
    expect(mensajeDeErrorAsistente(api(429, 'IA_PROVEEDOR_OCUPADO'))).not.toBe(
      MENSAJE_ASISTENTE_LIMITE,
    );
    expect(mensajeDeErrorAsistente(api(429, 'IA_CUOTA_AGOTADA'))).not.toBe(
      MENSAJE_ASISTENTE_OCUPADO,
    );
  });

  it('429 sin código o DEMASIADAS_SOLICITUDES (límite por minuto) → "Demasiados intentos seguidos…" del diccionario', () => {
    expect(mensajeDeErrorAsistente(api(429, 'DEMASIADAS_SOLICITUDES'))).toBe(
      MENSAJES_ERROR.DEMASIADAS_SOLICITUDES,
    );
    expect(mensajeDeErrorAsistente(api(429, null))).toBe(MENSAJES_ERROR.DEMASIADAS_SOLICITUDES);
    expect(MENSAJES_ERROR.DEMASIADAS_SOLICITUDES).toMatch(/^Demasiados intentos seguidos/);
  });

  it('429 con un código que la app no conoce → mensaje genérico (no se inventa una causa)', () => {
    expect(mensajeDeErrorAsistente(api(429, 'CODIGO_NUEVO'))).toBe(MENSAJE_GENERICO);
  });

  it('503 (IA apagada o proveedor caído) → "El asistente no está disponible por ahora", como estaba', () => {
    expect(mensajeDeErrorAsistente(api(503, 'IA_NO_DISPONIBLE'))).toBe(
      'El asistente no está disponible por ahora',
    );
    expect(mensajeDeErrorAsistente(api(503, null))).toBe(MENSAJE_ASISTENTE_NO_DISPONIBLE);
    expect(MENSAJE_ASISTENTE_NO_DISPONIBLE).toBe('El asistente no está disponible por ahora');
  });

  it('400 ROL_REQUERIDO (no debería ocurrir) → mensaje genérico', () => {
    expect(mensajeDeErrorAsistente(api(400, 'ROL_REQUERIDO'))).toBe(MENSAJE_GENERICO);
  });

  it('el resto, como estaba: código conocido → su mensaje; sin código o desconocido → genérico', () => {
    expect(mensajeDeErrorAsistente(api(400, 'VALIDACION'))).toBe(MENSAJES_ERROR.VALIDACION);
    expect(mensajeDeErrorAsistente(api(403, 'PROHIBIDO'))).toBe(MENSAJES_ERROR.PROHIBIDO);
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
    for (const [estado, codigo] of [
      [429, 'IA_PROVEEDOR_OCUPADO'],
      [429, 'IA_CUOTA_AGOTADA'],
      [503, 'IA_NO_DISPONIBLE'],
    ] as const) {
      expect(mensajeDeErrorAsistente(api(estado, codigo))).not.toContain('servidor que no');
    }
  });
});

describe('describirErrorAsistente: quién puede reintentar y en cuánto', () => {
  it('IA_PROVEEDOR_OCUPADO ofrece reintentar, con los segundos de detalles.reintentar_en_segundos', () => {
    expect(
      describirErrorAsistente(api(429, 'IA_PROVEEDOR_OCUPADO', { reintentar_en_segundos: 12 })),
    ).toEqual({ mensaje: MENSAJE_ASISTENTE_OCUPADO, reintentoSegundos: 12 });
  });

  it('sin detalles (el proveedor no dio Retry-After) son 5 segundos', () => {
    expect(describirErrorAsistente(api(429, 'IA_PROVEEDOR_OCUPADO')).reintentoSegundos).toBe(5);
    expect(describirErrorAsistente(api(429, 'IA_PROVEEDOR_OCUPADO', {})).reintentoSegundos).toBe(5);
  });

  it('con más de 60 segundos, el tope es 60', () => {
    expect(
      describirErrorAsistente(api(429, 'IA_PROVEEDOR_OCUPADO', { reintentar_en_segundos: 300 }))
        .reintentoSegundos,
    ).toBe(60);
  });

  it.each<[string, ErrorApi | Error]>([
    ['IA_CUOTA_AGOTADA (cuota diaria: reintentar no sirve)', api(429, 'IA_CUOTA_AGOTADA')],
    ['429 sin código', api(429, null)],
    ['DEMASIADAS_SOLICITUDES', api(429, 'DEMASIADAS_SOLICITUDES')],
    ['503', api(503, 'IA_NO_DISPONIBLE')],
    ['un error genérico', api(500, null)],
    ['sin conexión', new ErrorSinConexion()],
    ['tiempo agotado', new ErrorTimeout()],
    ['un Error cualquiera', new Error('x')],
  ])('%s: NO ofrece reintentar', (_caso, error) => {
    expect(describirErrorAsistente(error).reintentoSegundos).toBeNull();
  });

  it('el mensaje de describirErrorAsistente es el mismo de mensajeDeErrorAsistente', () => {
    for (const e of [
      api(429, 'IA_PROVEEDOR_OCUPADO'),
      api(429, 'IA_CUOTA_AGOTADA'),
      api(429, null),
      api(503, null),
      api(500, null),
    ]) {
      expect(describirErrorAsistente(e).mensaje).toBe(mensajeDeErrorAsistente(e));
    }
  });
});
