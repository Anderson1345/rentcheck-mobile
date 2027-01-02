// Lo del portal en la cola del Inicio de quien arrienda. El reloj es de mentira: «hoy» lo pone cada prueba.
import type { AnuncioPropio } from '../../api/anuncios';
import type { ConversacionArrienda } from '../../api/conversaciones';
import { panelEjemplo } from '../../pruebas/datosPanel';
import { colaDeTareas } from '../cola';
import { alguienPregunto, tareasDelPortal } from '../delPortal';
import { momentoDe } from '../momento';

const AHORA = new Date('2026-10-02T17:00:00Z'); // mediodía en Bogotá
const anuncio = (id: string, datos: Partial<AnuncioPropio> = {}) =>
  ({ id, unidad_nombre: `Apto ${id}`, situacion: 'VISIBLE', revision: null, preguntaron: 0, esperan_respuesta: 0, ...datos }) as AnuncioPropio;
const charla = (id: string, datos: Partial<ConversacionArrienda> = {}, nombre = 'Marta') =>
  ({
    id,
    estado: 'ABIERTA',
    toca: 'ESPERAR',
    anuncio: { id: 'a1', codigo: 'K7M2QX9A', titulo: 'Apartamento', unidad_id: 'u1', unidad: 'Apto a1' },
    quien_busca: { nombre },
    visita: null,
    ...datos,
  }) as ConversacionArrienda;
const visita = (escogido: string, estado = 'CONFIRMADA') => ({ visita: { estado, escogido } as ConversacionArrienda['visita'] });
const dice = (t: ReturnType<typeof tareasDelPortal>) => t.map((x) => [x.clave, x.titulo, x.detalle, x.destino]);

it('sin anuncios, o sin que nadie haya preguntado, no hay nada que decir ni conversación que pedir', () => {
  expect(tareasDelPortal({ anuncios: [] }, AHORA)).toEqual([]);
  expect(alguienPregunto([anuncio('a1')])).toBe(false);
  expect(alguienPregunto([anuncio('a1', { situacion: 'CERRADO', preguntaron: 4 })])).toBe(false);
  expect(alguienPregunto([anuncio('a1', { preguntaron: 1 })])).toBe(true);
});

describe('la visita de hoy', () => {
  it('dice la hora, el lugar y quién va, y abre esa visita', () => {
    const [t] = tareasDelPortal({ anuncios: [], conversaciones: [charla('c1', visita('2026-10-02T20:00:00Z'))] }, AHORA);
    expect(dice([t])).toEqual([
      ['visitas', 'Visita hoy a las 3:00\u00a0p.\u00a0m., Apto a1', 'Va Marta', { pathname: '/interesado/[id]/visita', params: { id: 'c1' } }],
    ]);
    expect(t.escena).toEqual({ titulo: 'Hoy tienes una visita', bajada: 'Marta, a las 3:00\u00a0p.\u00a0m., Apto a1' });
  });

  it('la de las 7 p. m. es de hoy aunque en UTC ya sea mañana, y la de mañana no sale', () => {
    const conversaciones = [charla('c1', visita('2026-10-03T00:00:00.000Z')), charla('c2', visita('2026-10-03T20:00:00Z'))];
    expect(tareasDelPortal({ anuncios: [], conversaciones }, AHORA).map((t) => t.titulo)).toEqual([
      'Visita hoy a las 7:00\u00a0p.\u00a0m., Apto a1',
    ]);
  });

  it('la que ya pasó, la cancelada o la que nadie confirmó no salen', () => {
    const conversaciones = [
      charla('c1', visita('2026-10-02T15:30:00Z')),
      charla('c2', visita('2026-10-02T20:00:00Z', 'CANCELADA')),
      charla('c3', { visita: { estado: 'PROPUESTA', escogido: null } as ConversacionArrienda['visita'] }),
    ];
    expect(tareasDelPortal({ anuncios: [], conversaciones }, AHORA)).toEqual([]);
  });

  it('varias van en una sola, con la primera', () => {
    const conversaciones = [charla('c1', visita('2026-10-02T22:00:00Z')), charla('c2', visita('2026-10-02T19:30:00Z'))];
    expect(tareasDelPortal({ anuncios: [], conversaciones }, AHORA)[0].escena?.boton).toBe('Ver las visitas');
    expect(dice(tareasDelPortal({ anuncios: [], conversaciones }, AHORA))).toEqual([
      ['visitas', '2 visitas hoy', 'La primera, a las 2:30\u00a0p.\u00a0m.', { pathname: '/interesados', params: {} }],
    ]);
  });
});

describe('quién espera respuesta', () => {
  it('una sola: su nombre y su conversación', () => {
    const conversaciones = [charla('c1', { toca: 'RESPONDER' }), charla('c2')];
    expect(dice(tareasDelPortal({ anuncios: [anuncio('a1', { preguntaron: 2, esperan_respuesta: 1 })], conversaciones }, AHORA))).toEqual([
      ['preguntas', 'Responderle a Marta', 'Apto a1', { pathname: '/interesado/[id]', params: { id: 'c1' } }],
    ]);
  });

  it('a quien no le sirvió ningún horario también se le debe respuesta', () => {
    const [t] = tareasDelPortal({ anuncios: [], conversaciones: [charla('c1', { toca: 'PROPONER_OTRO_HORARIO' })] }, AHORA);
    expect(t.titulo).toBe('Proponer otro horario a Marta');
    expect(t.escena).toEqual({ titulo: 'No sirvió ningún horario', bajada: 'Propón otros a Marta. Apto a1' });
  });

  it('mientras no llegan las conversaciones, cuántas dice el anuncio y a quiénes preguntaron por él', () => {
    const anuncios = [anuncio('a1', { preguntaron: 3, esperan_respuesta: 2 })];
    expect(dice(tareasDelPortal({ anuncios }, AHORA))).toEqual([
      ['preguntas', 'Responder a 2 personas', 'Apto a1', { pathname: '/interesados', params: { anuncio: 'a1' } }],
    ]);
  });

  it('a quien se bloqueó no se le debe respuesta, aunque el anuncio la cuente', () => {
    const anuncios = [anuncio('a1', { preguntaron: 1, esperan_respuesta: 1 })];
    expect(tareasDelPortal({ anuncios, conversaciones: [charla('c1', { toca: 'NADA', la_bloqueaste: true })] }, AHORA)).toEqual([]);
    // Con más páginas puede haber otra persona esperando.
    expect(tareasDelPortal({ anuncios, conversaciones: [charla('c1', { toca: 'NADA' })], hayMas: true }, AHORA)).toHaveLength(1);
  });

  it('quien no escribió un nombre no se llama «Quien busca»', () => {
    const [t] = tareasDelPortal({ anuncios: [], conversaciones: [charla('c1', { toca: 'RESPONDER' }, 'Quien busca')] }, AHORA);
    expect(t.titulo).toBe('Responder 1 pregunta');
    expect(t.escena?.titulo).toBe('Una persona espera tu respuesta');
  });
});

it('«¿sigue libre?» y en revisión abren ese anuncio; con varios, la lista', () => {
  const uno = [anuncio('a1', { situacion: 'POR_CONFIRMAR' }), anuncio('a2', { situacion: 'EN_REVISION', revision: { desde: '', explicacion: null, puede_explicar: true } })];
  expect(dice(tareasDelPortal({ anuncios: uno }, AHORA))).toEqual([
    ['sigueLibre', 'Decir si sigue libre, Apto a1', 'El anuncio no se ve hasta que lo digas', { pathname: '/mi-anuncio/[id]', params: { id: 'a1' } }],
    ['enRevision', 'Anuncio en revisión, Apto a2', 'Puedes contar tu versión', { pathname: '/mi-anuncio/[id]', params: { id: 'a2' } }],
  ]);
  const dos = [anuncio('a1', { situacion: 'POR_CONFIRMAR' }), anuncio('a2', { situacion: 'POR_CONFIRMAR' })];
  expect(dice(tareasDelPortal({ anuncios: dos }, AHORA))).toEqual([
    ['sigueLibre', 'Decir si siguen libres 2 lugares', 'Los anuncios no se ven hasta que lo digas', '/mis-anuncios'],
  ]);
});

it('en revisión, después de contar la versión ya no hay nada que hacer', () => {
  const a = anuncio('a1', { situacion: 'EN_REVISION', revision: { desde: '', explicacion: 'Es mío', puede_explicar: false } });
  expect(tareasDelPortal({ anuncios: [a] }, AHORA)).toEqual([]);
});

it('en la cola: la visita va primero, quien espera respuesta antes de cobrar, y lo del anuncio después de los arreglos', () => {
  const panel = panelEjemplo({
    mora: { contratos: 1, periodos: 1, total_centavos: 100 },
    pendientes: { ...panelEjemplo().pendientes, comprobantes_por_validar: 1, solicitudes_abiertas: { total: 1, urgentes: 0 } },
  });
  const portal = tareasDelPortal(
    {
      anuncios: [anuncio('a1', { situacion: 'POR_CONFIRMAR', preguntaron: 2 })],
      conversaciones: [charla('c1', visita('2026-10-02T20:00:00Z')), charla('c2', { toca: 'RESPONDER' })],
    },
    AHORA,
  );
  const cola = colaDeTareas(panel, new Set(), portal);
  const claves = cola.map((t) => t.clave);
  expect(claves.slice(0, 2)).toEqual(['visitas', 'comprobantes']);
  expect(claves.indexOf('preguntas')).toBeLessThan(claves.indexOf('cobrar'));
  expect(claves.indexOf('sigueLibre')).toBeGreaterThan(claves.indexOf('solicitudes'));
  expect(momentoDe(cola[0], panel)).toEqual({
    escena: 'libre',
    titulo: 'Hoy tienes una visita',
    bajada: expect.stringContaining('3:00\u00a0p.\u00a0m.'),
    boton: { titulo: 'Ver la visita', destino: cola[0].destino },
  });
});
