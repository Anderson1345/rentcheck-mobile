// Lectura tolerante de la respuesta (IA2-A): lo que la app no conoce se ignora sin romper el chat, y las cifras
// pasan como llegan.
import type { RespuestaAsistente } from '../../api/asistente';
import type { RolSesion } from '../../sesion/tipos';
import { estaReemplazado, type MensajeChat } from '../conversacion';
import { prepararRespuesta } from '../respuesta';
import { esEmergencia, resumenDeTexto, textoConsultado } from '../textos';

const RECIBIDA = Date.UTC(2026, 9, 2, 17);
const base = { respuesta: 'Hola.', acciones: [], herramientas_usadas: [] };
const preparar = (extra: object, rol: RolSesion = 'arrendador') =>
  prepararRespuesta({ ...base, ...extra } as unknown as RespuestaAsistente, rol, RECIBIDA);

const CONTRATO = {
  tipo: 'CONTRATO',
  datos: {
    inmueble_id: 'i1', unidad_id: 'u1', unidad: 'Apto 101', direccion: 'Calle 1', plantilla: 'VIVIENDA_URBANA',
    inquilino_nombre: 'Nombre Apellido', canon_centavos: 120_000_000, dia_pago: 5, forma_pago: 'transferencia',
    fecha_inicio: '2026-11-01', fecha_fin: '2027-10-31', duracion_meses: 12,
  },
  primer_cobro: { periodo: '2026-11', fecha_limite: '2026-11-05', monto_centavos: 120_000_000 },
  faltantes: ['INQUILINO_CEDULA', 'INQUILINO_TELEFONO'],
  opciones_unidad: [],
  avisos: [],
};
const COBROS = {
  tipo: 'COBROS',
  contratos: [{ contrato_id: 'c1', inquilino: null, unidad: 'Apto 101', saldo_centavos: 1, periodos: 1, dias_mora: 3, periodo_mas_antiguo: '2026-09' }],
  total_centavos: 1,
  omitidos: 0,
};
const ARREGLO = {
  tipo: 'ARREGLO', contrato_id: 'c1', unidad_id: 'u1', unidad: 'Apto 101', descripcion: 'Gotea', urgencia: 'ALTO',
  opciones_contrato: [], emergencia: true,
};

it('un servidor anterior, sin los campos nuevos: todo como antes', () => {
  expect(preparar({})).toEqual({
    texto: 'Hola.', acciones: [], tarjetas: [], fuentes: [], borrador: null,
    calculadoEn: '2026-10-02T17:00:00.000Z',
  });
});

describe('emergencia', () => {
  const FRASE = 'Si hay peligro, llama primero al 123, o al 164 si es gas.';
  it.each([
    ['true, sin borrador ni frase', { emergencia: true }, true],
    ['false, aunque esté la frase', { emergencia: false, respuesta: FRASE }, false],
    ['ausente, con la frase', { respuesta: FRASE }, true],
    ['ausente, sin la frase', {}, false],
    ['con un valor que no es sí o no, cuenta como ausente', { emergencia: 'no', respuesta: FRASE }, true],
    ['el borrador la marca', { emergencia: false, borrador: ARREGLO }, true],
  ])('%s', (_, extra, esperada) => {
    expect(esEmergencia(preparar(extra, 'inquilino'))).toBe(esperada);
  });
});

describe('borrador', () => {
  it('lee los tres tipos, cada uno en su rol', () => {
    expect(preparar({ borrador: CONTRATO }).borrador).toMatchObject({
      tipo: 'CONTRATO', datos: { canon_centavos: 120_000_000, fecha_fin: '2027-10-31' },
    });
    expect(preparar({ borrador: COBROS }).borrador).toMatchObject({ tipo: 'COBROS', total_centavos: 1 });
    expect(preparar({ borrador: ARREGLO }, 'inquilino').borrador).toMatchObject({ emergencia: true });
    expect(preparar({ borrador: ARREGLO }).borrador).toBeNull();
    expect(preparar({ borrador: CONTRATO }, 'inquilino').borrador).toBeNull();
  });

  it.each([
    ['un tipo desconocido', { tipo: 'PAZ_Y_SALVO', datos: {} }],
    ['sin datos', { tipo: 'CONTRATO' }],
    ['texto', 'CONTRATO'],
    ['nulo', null],
    ['cobros sin contratos', { ...COBROS, contratos: [] }],
  ])('ignora %s y conserva el texto', (_, borrador) => {
    expect(preparar({ borrador })).toMatchObject({ texto: 'Hola.', borrador: null });
  });

  it('un dato suelto que no sirve queda como faltante, no tumba el borrador', () => {
    const { borrador } = preparar({
      borrador: { ...CONTRATO, datos: { ...CONTRATO.datos, canon_centavos: 1.5, fecha_inicio: '2026-02-31' }, primer_cobro: { x: 1 } },
    });
    expect(borrador).toMatchObject({ primer_cobro: null, datos: { canon_centavos: null, fecha_inicio: null, dia_pago: 5 } });
  });
});

describe('tarjetas', () => {
  const fila = (extra: object = {}) => ({ etiqueta: 'Saldo', valor_centavos: 100, tono: 'NEUTRO', ...extra });
  const tarjeta = (filas: unknown[], extra: object = {}) => ({ tipo: 'LISTA', titulo: 'Deudas', filas, ...extra });

  it('ignora tipos desconocidos, tarjetas vacías y filas ilegibles', () => {
    const { tarjetas } = preparar({
      tarjetas: [
        tarjeta([fila()], { tipo: 'MAPA' }),
        tarjeta([]),
        null,
        tarjeta([fila(), { sin: 'etiqueta' }, fila({ etiqueta: 'Otro', valor_centavos: 'mil', tono: 'NUEVO' })], { total: 9 }),
      ],
    });
    expect(tarjetas).toHaveLength(1);
    expect(tarjetas[0].total).toBe(9);
    expect(tarjetas[0].filas.map((f) => [f.etiqueta, f.valor_centavos, f.tono])).toEqual([
      ['Saldo', 100, 'NEUTRO'],
      ['Otro', undefined, 'NEUTRO'],
    ]);
  });

  it('una fila abre lo que su rol puede abrir, y ese destino no se repite como botón', () => {
    const destino = { objeto: 'CONTRATO', contratoId: 'c1' };
    const respuesta = {
      tarjetas: [tarjeta([fila({ destino }), fila({ destino: { objeto: 'PAGO', pagoId: 'p1' } }), fila({ destino: 7 })])],
      acciones: [
        { tipo: 'ABRIR_PANTALLA', etiqueta: 'Ver contrato', destino },
        { tipo: 'ABRIR_PANTALLA', etiqueta: 'Estado', destino: { objeto: 'ESTADO_CUENTA', contratoId: 'c1' } },
      ],
    };
    const inquilino = preparar(respuesta, 'inquilino');
    expect(inquilino.tarjetas[0].filas.map((f) => f.destino !== null)).toEqual([true, false, false]);
    expect(inquilino.acciones.map((a) => a.etiqueta)).toEqual(['Estado']);
    expect(preparar(respuesta).tarjetas[0].filas[1].destino).toMatchObject({
      href: { pathname: '/pago/[id]', params: { id: 'p1' } },
    });
  });
});

it('una fuente legal solo se puede abrir si el enlace es https', () => {
  const fuente = { norma: 'Ley 820 de 2003', articulo: '20', titulo: 'Reajuste', fecha_verificacion: '2026-09-01' };
  const urls = ['https://ejemplo.gov.co/x', 'http://ejemplo.gov.co', 'javascript:alert(1)', 'https://', undefined];
  const { fuentes } = preparar({ fuentes_legales: urls.map((url) => ({ ...fuente, url })) });
  expect(fuentes.map((f) => f.url)).toEqual(['https://ejemplo.gov.co/x', null, null, null, null]);
});

describe('hora de consulta', () => {
  it('usa calculado_en; si no llega o no se entiende, la hora de recepción', () => {
    expect(preparar({ calculado_en: '2026-10-02T15:04:00Z' }).calculadoEn).toBe('2026-10-02T15:04:00.000Z');
    expect(preparar({ calculado_en: 'ayer' }).calculadoEn).toBe('2026-10-02T17:00:00.000Z');
  });

  it('se escribe en hora de Bogotá, con la fecha si ya es otro día', () => {
    // 04:30Z del 3 = 11:30 p. m. del 2 en Bogotá.
    const instante = '2026-10-03T04:30:00Z';
    expect(textoConsultado(instante, new Date('2026-10-03T04:50:00Z'))).toBe('Consultado a las 11:30 p. m.');
    expect(textoConsultado(instante, new Date('2026-10-03T06:00:00Z'))).toContain('a las 11:30 p. m.');
    expect(textoConsultado(instante, new Date('2026-10-03T06:00:00Z'))).toMatch(/^Consultado el /);
    expect(textoConsultado('2026-10-02T17:05:00Z', new Date('2026-10-02T18:00:00Z'))).toBe('Consultado a las 12:05 p. m.');
    expect(textoConsultado('2026-10-02T05:05:00Z', new Date('2026-10-02T18:00:00Z'))).toBe('Consultado a las 12:05 a. m.');
  });
});

describe('texto junto a un borrador', () => {
  const resumir = (texto: string, borrador: object, rol: RolSesion = 'arrendador') =>
    resumenDeTexto(texto, preparar({ borrador }, rol).borrador!);
  const OPCION = { inmueble_id: 'i', unidad_id: 'u', unidad: 'Apto 101', direccion: 'Calle 1', libre: true };

  it('deja la primera línea, las preguntas y lo que no se pudo; lo repetido queda en «Ver todo»', () => {
    expect(
      resumir(
        [
          'Preparé el borrador del contrato.',
          'Arriendo de $1.164.000 al mes.',
          'Hay varias unidades que coinciden. ¿Cuál es? Apto 101 (Calle 1); Apto 102 (Calle 1).',
          'No pude confirmar el canon: escríbelo en cifras.',
          'Falta: la cédula.',
          'Ojo: supera el tope.',
          'Ojo: otra cosa.',
          'Es solo una propuesta.',
        ].join('\n'),
        { ...CONTRATO, opciones_unidad: [OPCION], avisos: [{ codigo: 'SUPERA_TOPE', mensaje: 'supera el tope.' }] },
      ),
    ).toEqual({
      resumen: [
        'Preparé el borrador del contrato.',
        'Hay varias unidades que coinciden. ¿Cuál es?',
        'No pude confirmar el canon: escríbelo en cifras.',
        'Ojo: otra cosa.',
      ].join('\n'),
      hayMas: true,
    });
  });

  it('sin opciones para tocar, la pregunta va completa', () => {
    const texto = 'Preparé el borrador.\n¿Cuál es? Apto 101 o Apto 102.';
    expect(resumir(texto, CONTRATO)).toEqual({ resumen: texto, hayMas: false });
  });

  it('nunca oculta una emergencia', () => {
    const { resumen } = resumir(
      'Si hay peligro, llama primero al 123, o al 164 si es gas.\nPreparé la solicitud.\nGotea.',
      ARREGLO,
      'inquilino',
    );
    expect(resumen).toBe('Si hay peligro, llama primero al 123, o al 164 si es gas.\nPreparé la solicitud.');
  });
});

it('un borrador queda reemplazado por uno posterior del mismo tipo, salvo que ya se usó', () => {
  const de = (id: number, borrador: object, extra: object = {}) =>
    ({ id, autor: 'ASISTENTE', texto: '', acciones: [], borrador, ...extra }) as unknown as MensajeChat;
  const uso = { uso: { tipo: 'CONTRATO_CREADO', contratoId: 'c' } };
  const lista = [de(1, CONTRATO), de(2, COBROS), de(3, CONTRATO, uso), de(4, CONTRATO)];
  expect(lista.map((m) => estaReemplazado(m, lista))).toEqual([true, false, false, false]);
});
