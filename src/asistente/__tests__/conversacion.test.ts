import {
  LARGO_MAXIMO_MENSAJE,
  LARGO_MAXIMO_TURNO,
  MAXIMO_TURNOS,
  armarCuerpo,
  rolParaEnviar,
  type MensajeChat,
} from '../conversacion';

const mensaje = (autor: MensajeChat['autor'], texto: string, id = 1): MensajeChat => ({
  id,
  autor,
  texto,
  acciones: [],
});

describe('armarCuerpo: historial', () => {
  it('sin turnos anteriores no manda historial', () => {
    expect(armarCuerpo('Hola', [], undefined)).toEqual({ mensaje: 'Hola' });
  });

  it('manda los turnos anteriores como { autor, texto }, en orden', () => {
    const cuerpo = armarCuerpo(
      '¿Y el segundo?',
      [mensaje('USUARIO', 'uno', 1), mensaje('ASISTENTE', 'dos', 2)],
      undefined,
    );
    expect(cuerpo.historial).toEqual([
      { autor: 'USUARIO', texto: 'uno' },
      { autor: 'ASISTENTE', texto: 'dos' },
    ]);
  });

  it('manda solo los últimos 10 turnos', () => {
    const turnos = Array.from({ length: 14 }, (_, i) =>
      mensaje(i % 2 === 0 ? 'USUARIO' : 'ASISTENTE', `turno ${i}`, i),
    );
    const cuerpo = armarCuerpo('siguiente', turnos, undefined);
    expect(cuerpo.historial).toHaveLength(MAXIMO_TURNOS);
    expect(MAXIMO_TURNOS).toBe(10);
    expect(cuerpo.historial?.[0].texto).toBe('turno 4');
    expect(cuerpo.historial?.[9].texto).toBe('turno 13');
  });

  it('corta cada texto del historial a 1500 caracteres', () => {
    const largo = 'a'.repeat(LARGO_MAXIMO_TURNO + 300);
    const cuerpo = armarCuerpo('hola', [mensaje('ASISTENTE', largo)], undefined);
    expect(cuerpo.historial?.[0].texto).toHaveLength(1500);
    expect(LARGO_MAXIMO_TURNO).toBe(1500);
  });

  it('un turno vacío (el servidor pide 1 a 1500 caracteres) no se manda', () => {
    const cuerpo = armarCuerpo('hola', [mensaje('USUARIO', '   ', 1), mensaje('ASISTENTE', 'ok', 2)], undefined);
    expect(cuerpo.historial).toEqual([{ autor: 'ASISTENTE', texto: 'ok' }]);
  });

  it('el mensaje se recorta a 1000 caracteres', () => {
    const cuerpo = armarCuerpo('b'.repeat(LARGO_MAXIMO_MENSAJE + 50), [], undefined);
    expect(cuerpo.mensaje).toHaveLength(1000);
    expect(LARGO_MAXIMO_MENSAJE).toBe(1000);
  });

  it('no incluye las acciones ni el id en lo que manda', () => {
    const conAcciones: MensajeChat = {
      id: 7,
      autor: 'ASISTENTE',
      texto: 'mira',
      acciones: [{ clave: 'k', etiqueta: 'Ver', tipo: 'ruta', href: { pathname: '/pagos' } }],
    };
    const cuerpo = armarCuerpo('hola', [conAcciones], undefined);
    expect(cuerpo.historial?.[0]).toEqual({ autor: 'ASISTENTE', texto: 'mira' });
  });
});

describe('armarCuerpo y rolParaEnviar: el rol', () => {
  it('sin rol, el cuerpo no trae la clave rol', () => {
    expect('rol' in armarCuerpo('hola', [], undefined)).toBe(false);
  });

  it('con rol, lo manda', () => {
    expect(armarCuerpo('hola', [], 'ARRENDADOR').rol).toBe('ARRENDADOR');
  });

  it('solo se manda el rol si la sesión tiene ambos roles', () => {
    expect(rolParaEnviar('arrendador', ['arrendador'])).toBeUndefined();
    expect(rolParaEnviar('inquilino', ['inquilino'])).toBeUndefined();
    expect(rolParaEnviar('arrendador', ['arrendador', 'inquilino'])).toBe('ARRENDADOR');
    expect(rolParaEnviar('inquilino', ['inquilino', 'arrendador'])).toBe('INQUILINO');
  });
});
