// Quién tiene ventana en Pagos y en qué orden: lo dicen el Panel y los pagos por revisar del servidor.
import type { ContratoResumen, PeriodoCuenta } from '../../../../api/contratos';
import type { PagoRespuesta } from '../../../../api/pagos';
import type { PanelArrendador } from '../../../../api/panel';
import { morosoEjemplo } from '../../../../pruebas/datosPanel';
import { trazoOndas } from '../../PapelRecibo';
import { ventanasDeMeses } from '../meses';
import { pisosDePagos, ventanasDePisos } from '../pisos';

const contrato = (id: string, estado = 'ACTIVO', estado_pago = 'AL_DIA') =>
  ({
    id,
    estado,
    estado_pago,
    unidad: { id: `u-${id}`, nombre: `Apto ${id}` },
    inquilino: { id: `i-${id}`, nombre: `Persona ${id}` },
  }) as unknown as ContratoResumen;

const panel = (morosos: PanelArrendador['morosos'], contratos = morosos.length) => ({
  mora: { contratos, periodos: 0, total_centavos: 0 },
  morosos,
});
const pago = (contrato_id: string, nombre = `Persona ${contrato_id}`) =>
  ({
    contrato_id,
    contrato: { inquilino: { nombre }, unidad: { nombre: `Apto ${contrato_id}` } },
  }) as unknown as Pick<PagoRespuesta, 'contrato_id' | 'contrato'>;

describe('pisosDePagos', () => {
  it('primero quienes deben (en el orden del Panel), luego los que tienen algo por revisar, y aparte los que van al día', () => {
    const { atentos, alDia } = pisosDePagos(
      [contrato('a'), contrato('b'), contrato('c'), contrato('d')],
      panel([
        morosoEjemplo({ contrato_id: 'd', periodos: 3 }),
        morosoEjemplo({ contrato_id: 'b', periodos: 1 }),
      ]),
      [pago('c'), pago('b')],
    );
    expect(atentos.map((p) => [p.contratoId, p.estado?.texto, p.debe])).toEqual([
      ['d', 'Debe 3 meses', true],
      ['b', 'Debe 1 mes', true],
      ['c', 'Por revisar', false],
    ]);
    expect(alDia.map((p) => [p.contratoId, p.estado?.texto])).toEqual([['a', 'Al día']]);
  });

  it('un pago por revisar de un contrato que ya terminó también espera, una sola vez', () => {
    const { atentos, alDia } = pisosDePagos(
      [contrato('x', 'VENCIDO'), contrato('c')],
      panel([]),
      [pago('x', 'Rosa Pardo'), pago('x', 'Rosa Pardo'), pago('c')],
    );
    expect(atentos.map((p) => [p.contratoId, p.nombre, p.estado?.texto])).toEqual([
      ['c', 'Persona c', 'Por revisar'],
      ['x', 'Rosa Pardo', 'Por revisar'],
    ]);
    expect(alDia).toEqual([]);
  });

  it('si el Panel no trae a todos los que deben, de los demás habla su contrato: nadie en mora sale «Al día»', () => {
    const { atentos, alDia } = pisosDePagos(
      [contrato('z', 'ACTIVO', 'EN_MORA'), contrato('a', 'ACTIVO', 'AL_DIA')],
      panel([morosoEjemplo({ contrato_id: 'b' })], 2),
      [],
    );
    expect(atentos.map((p) => [p.contratoId, p.estado?.texto])).toEqual([
      ['b', 'Debe 1 mes'],
      ['z', 'Debe'],
    ]);
    expect(alDia.map((p) => p.contratoId)).toEqual(['a']);
  });

  it('mientras falte el Panel o lo que hay por revisar, no dice que alguien está al día', () => {
    for (const [conPanel, porRevisar] of [
      [undefined, []],
      [panel([]), undefined],
    ] as const) {
      const { alDia } = pisosDePagos([contrato('a')], conPanel, porRevisar);
      expect(alDia[0].estado).toBeNull();
    }
  });

  it('un contrato cerrado sale solo si todavía debe', () => {
    const cerrados = [contrato('x', 'TERMINADO_ANTICIPADAMENTE'), contrato('y', 'TERMINADO_ANTICIPADAMENTE')];
    const { atentos, alDia } = pisosDePagos(cerrados, panel([morosoEjemplo({ contrato_id: 'x' })]), []);
    expect(atentos.map((p) => p.contratoId)).toEqual(['x']);
    expect(alDia).toEqual([]);
  });

  it('si el Panel no trae el nombre, se dice la unidad y su dirección', () => {
    const { atentos } = pisosDePagos([], panel([morosoEjemplo({ inquilino: null })]), []);
    expect(atentos[0]).toMatchObject({ nombre: 'Apto 202', unidad: 'Carrera 15 # 85-32' });
  });
});

describe('ventanasDePisos', () => {
  const piso = (contratoId: string, nombre: string, unidad: string) => ({
    contratoId,
    nombre,
    unidad,
    debe: false,
    estado: null,
  });

  it('el primer nombre; si se repite, el apellido; si aun así se repite, la unidad', () => {
    const ventanas = ventanasDePisos([
      piso('1', 'Julián Mora', 'Apto 1'),
      piso('2', 'Laura Gómez', 'Apto 2'),
      piso('3', 'Laura Díaz', 'Apto 3'),
      piso('4', 'Ana Paz', 'Apto 4'),
      piso('5', 'Ana Paz', 'Apto 5'),
      piso('6', 'Apto 6', 'Carrera 15 # 85-32'),
    ]);
    expect(ventanas.map((v) => v.nombre)).toEqual([
      'Julián',
      'Laura Gómez',
      'Laura Díaz',
      'Ana, Apto 4',
      'Ana, Apto 5',
      'Apto 6',
    ]);
    // Se oye el nombre completo, y mientras no se sepa cómo va no se dice nada.
    expect(ventanas[0]).toMatchObject({ clase: 'futuro', etiqueta: 'Julián Mora, Apto 1' });
  });
});

describe('ventanasDeMeses', () => {
  const mes = (periodo: string, estado = 'PAGADO') =>
    ({ periodo: `${periodo}-01T00:00:00.000Z`, estado }) as PeriodoCuenta;
  const seguidos = (cuantos: number) =>
    Array.from({ length: cuantos }, (_, i) =>
      mes(`${2030 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`),
    );

  it('en orden, con lo que dice el servidor de cada uno', () => {
    const { ventanas, ocultos } = ventanasDeMeses(
      [mes('2031-03', 'VENCIDO'), mes('2031-01'), mes('2031-02', 'EN_REVISION')],
      { todos: false, hasta: null },
    );
    expect(ventanas).toEqual([
      { clave: '2031-01', nombre: 'enero', clase: 'pago' },
      { clave: '2031-02', nombre: 'febrero', clase: 'revision' },
      { clave: '2031-03', nombre: 'marzo', clase: 'debe' },
    ]);
    expect(ocultos).toBe(0);
  });

  it('los últimos 12; al abrir los demás, el año se escribe porque el mes se repite', () => {
    const corto = ventanasDeMeses(seguidos(14), { todos: false, hasta: null });
    expect(corto.ocultos).toBe(2);
    expect(corto.ventanas).toHaveLength(12);
    expect(corto.ventanas[0].nombre).toBe('marzo');
    const todos = ventanasDeMeses(seguidos(14), { todos: true, hasta: null });
    expect(todos.ocultos).toBe(0);
    expect(todos.ventanas[0].nombre).toBe('enero 2030');
  });

  it('los que siguen llegan hasta que termina el arriendo; sin fecha, ninguno', () => {
    const con = ventanasDeMeses([mes('2031-11')], { todos: false, hasta: '2032-01-15' });
    expect([0, 1, 2].map(con.siguientes)).toEqual(['diciembre', 'enero', null]);
    expect(ventanasDeMeses([mes('2031-11')], { todos: false, hasta: null }).siguientes(0)).toBeNull();
  });
});

describe('trazoOndas', () => {
  it.each([[1], [320], [333], [700]])('las ondas van de lado a lado con %d de ancho', (ancho) => {
    const trazo = trazoOndas(ancho);
    const pasos = [...trazo.matchAll(/q \S+ \S+ (\S+) 0/g)].map((m) => -Number(m[1]));
    expect(pasos.length).toBeGreaterThan(0);
    expect(pasos.reduce((a, b) => a + b, 0)).toBeCloseTo(ancho, 6);
    expect(trazo.startsWith(`M0 0 H${ancho} `)).toBe(true);
  });
});
