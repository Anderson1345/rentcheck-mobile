import type { AccionAsistente } from '../../api/asistente';
import { destinoDeAccion, MAXIMO_ACCIONES, prepararAcciones } from '../acciones';

type Objeto = AccionAsistente['destino']['objeto'];

function accion(
  objeto: Objeto,
  destino: Partial<AccionAsistente['destino']> = {},
  etiqueta = 'Abrir',
  tipo: AccionAsistente['tipo'] = 'ABRIR_PANTALLA',
): AccionAsistente {
  return { tipo, etiqueta, destino: { objeto, ...destino } };
}

describe('destinoDeAccion: cada objeto, por rol', () => {
  it('CONTRATO → detalle del contrato de cada rol', () => {
    expect(destinoDeAccion(accion('CONTRATO', { contratoId: 'c1' }), 'arrendador')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/contrato/[id]', params: { id: 'c1' } },
    });
    expect(destinoDeAccion(accion('CONTRATO', { contratoId: 'c1' }), 'inquilino')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/mi-contrato/[id]', params: { id: 'c1' } },
    });
  });

  it('ESTADO_CUENTA → la pantalla de estado de cuenta del rol (son distintas)', () => {
    expect(destinoDeAccion(accion('ESTADO_CUENTA', { contratoId: 'c1' }), 'arrendador')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/contrato/[id]/estado-cuenta', params: { id: 'c1' } },
    });
    expect(destinoDeAccion(accion('ESTADO_CUENTA', { contratoId: 'c1' }), 'inquilino')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/mi-contrato/[id]/estado-cuenta', params: { id: 'c1' } },
    });
  });

  it('PAGO → detalle y validación del pago (solo arrendador; el inquilino no tiene detalle de pago)', () => {
    expect(destinoDeAccion(accion('PAGO', { pagoId: 'p1' }), 'arrendador')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/pago/[id]', params: { id: 'p1' } },
    });
    expect(destinoDeAccion(accion('PAGO', { pagoId: 'p1', contratoId: 'c1' }), 'inquilino')).toBeNull();
  });

  it('RECIBO → arrendador: el detalle del pago (ahí vive su recibo); inquilino: Mis recibos del contrato, con el pago abierto', () => {
    expect(destinoDeAccion(accion('RECIBO', { pagoId: 'p1' }), 'arrendador')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/pago/[id]', params: { id: 'p1' } },
    });
    expect(
      destinoDeAccion(accion('RECIBO', { contratoId: 'c1', pagoId: 'p1' }), 'inquilino'),
    ).toEqual({
      tipo: 'ruta',
      href: { pathname: '/mi-contrato/[id]/recibos', params: { id: 'c1', pagoId: 'p1' } },
    });
    // Sin pago, el inquilino llega a la lista de recibos.
    expect(destinoDeAccion(accion('RECIBO', { contratoId: 'c1' }), 'inquilino')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/mi-contrato/[id]/recibos', params: { id: 'c1' } },
    });
  });

  it('PAZ_Y_SALVO → documentos del contrato (arrendador) o la sección de documentos de Mi contrato (inquilino)', () => {
    expect(destinoDeAccion(accion('PAZ_Y_SALVO', { contratoId: 'c1' }), 'arrendador')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/contrato/[id]/documentos', params: { id: 'c1' } },
    });
    expect(destinoDeAccion(accion('PAZ_Y_SALVO', { contratoId: 'c1' }), 'inquilino')).toEqual({
      tipo: 'ruta',
      href: { pathname: '/mi-contrato/[id]', params: { id: 'c1', seccion: 'documentos' } },
    });
  });

  it('DOCUMENTO_CONTRATO → abrir el documento con el mecanismo de siempre (pide la URL al tocar)', () => {
    for (const rol of ['arrendador', 'inquilino'] as const) {
      expect(
        destinoDeAccion(
          accion('DOCUMENTO_CONTRATO', { contratoId: 'c1', documentoId: 'd1' }, 'Abrir', 'ABRIR_DOCUMENTO'),
          rol,
        ),
      ).toEqual({ tipo: 'documento', contratoId: 'c1', documentoId: 'd1' });
    }
  });
});

describe('destinoDeAccion: lo que no se puede abrir se oculta (null), sin fallar', () => {
  it.each<[Objeto, Partial<AccionAsistente['destino']>]>([
    ['CONTRATO', {}],
    ['ESTADO_CUENTA', {}],
    ['PAGO', {}],
    ['RECIBO', {}],
    ['PAZ_Y_SALVO', {}],
    ['DOCUMENTO_CONTRATO', { contratoId: 'c1' }],
    ['DOCUMENTO_CONTRATO', { documentoId: 'd1' }],
    ['CONTRATO', { contratoId: '' }],
    ['CONTRATO', { contratoId: '   ' }],
  ])('%s con %j (arrendador e inquilino)', (objeto, destino) => {
    expect(destinoDeAccion(accion(objeto, destino), 'arrendador')).toBeNull();
    expect(destinoDeAccion(accion(objeto, destino), 'inquilino')).toBeNull();
  });

  it('el inquilino no tiene destino cuando solo llega pagoId (RECIBO sin contrato)', () => {
    expect(destinoDeAccion(accion('RECIBO', { pagoId: 'p1' }), 'inquilino')).toBeNull();
  });

  it('un objeto que esta versión no conoce se oculta', () => {
    const rara = { tipo: 'ABRIR_PANTALLA', etiqueta: 'X', destino: { objeto: 'NUEVO' } };
    expect(destinoDeAccion(rara as unknown as AccionAsistente, 'arrendador')).toBeNull();
  });
});

describe('prepararAcciones', () => {
  it('conserva el orden, la etiqueta que armó el servidor y una clave por destino', () => {
    const acciones = prepararAcciones(
      [
        accion('ESTADO_CUENTA', { contratoId: 'c1' }, 'Ver estado de cuenta'),
        accion('CONTRATO', { contratoId: 'c1' }, 'Ver contrato'),
      ],
      'arrendador',
    );
    expect(acciones.map((a) => a.etiqueta)).toEqual(['Ver estado de cuenta', 'Ver contrato']);
    expect(new Set(acciones.map((a) => a.clave)).size).toBe(2);
  });

  it('quita los duplicados (mismo destino), aunque cambie la etiqueta', () => {
    const acciones = prepararAcciones(
      [
        accion('CONTRATO', { contratoId: 'c1' }, 'Ver contrato'),
        accion('CONTRATO', { contratoId: 'c1' }, 'Abrir contrato'),
        accion('CONTRATO', { contratoId: 'c2' }, 'Ver contrato'),
      ],
      'arrendador',
    );
    expect(acciones.map((a) => a.etiqueta)).toEqual(['Ver contrato', 'Ver contrato']);
  });

  it('dos destinos del servidor que en este rol llevan a la misma pantalla cuentan como uno (RECIBO y PAGO del arrendador)', () => {
    const acciones = prepararAcciones(
      [accion('PAGO', { pagoId: 'p1' }, 'Ver pago'), accion('RECIBO', { pagoId: 'p1' }, 'Ver recibo')],
      'arrendador',
    );
    expect(acciones).toHaveLength(1);
  });

  it('oculta los que no existen para el rol o no traen id, sin perder los demás', () => {
    const acciones = prepararAcciones(
      [
        accion('PAGO', { pagoId: 'p1' }, 'Ver pago'),
        accion('CONTRATO', {}, 'Ver contrato'),
        accion('ESTADO_CUENTA', { contratoId: 'c1' }, 'Ver estado de cuenta'),
      ],
      'inquilino',
    );
    expect(acciones.map((a) => a.etiqueta)).toEqual(['Ver estado de cuenta']);
  });

  it(`muestra como máximo ${MAXIMO_ACCIONES}`, () => {
    const muchas = Array.from({ length: 8 }, (_, i) =>
      accion('CONTRATO', { contratoId: `c${i}` }, `Contrato ${i}`),
    );
    expect(prepararAcciones(muchas, 'arrendador')).toHaveLength(MAXIMO_ACCIONES);
    expect(MAXIMO_ACCIONES).toBe(5);
  });

  it('sin acciones (o algo que no es una lista) devuelve una lista vacía', () => {
    expect(prepararAcciones([], 'arrendador')).toEqual([]);
    expect(prepararAcciones(undefined as unknown as AccionAsistente[], 'arrendador')).toEqual([]);
  });

  it('una etiqueta vacía no produce un botón sin texto: usa un texto por defecto del objeto', () => {
    const [a] = prepararAcciones([accion('CONTRATO', { contratoId: 'c1' }, '  ')], 'arrendador');
    expect(a.etiqueta).toBe('Abrir contrato');
  });
});
