// Quién sale en «Mes a mes» y en qué orden: lo dicen el Panel y los pagos por revisar del servidor.
import type { ContratoResumen } from '../../../../api/contratos';
import type { PagoRespuesta } from '../../../../api/pagos';
import type { PanelArrendador } from '../../../../api/panel';
import { morosoEjemplo } from '../../../../pruebas/datosPanel';
import { trazoOndas } from '../../PapelRecibo';
import { mesesDePisos, pisosDeMesAMes } from '../pisos';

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
const pago = (contrato_id: string, mes = '2031-04', concepto?: 'SALDO_ANTERIOR') =>
  ({ contrato_id, periodo: `${mes}-01T00:00:00.000Z`, concepto }) as Pick<
    PagoRespuesta,
    'contrato_id' | 'periodo' | 'concepto'
  >;

describe('pisosDeMesAMes', () => {
  it('primero quienes deben (en el orden del Panel), luego los que tienen algo por revisar, y aparte los que van al día', () => {
    const { atentos, alDia } = pisosDeMesAMes(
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

  it('las ventanas: lo que debe y lo que falta por revisar; en el mismo mes manda la deuda', () => {
    const { atentos } = pisosDeMesAMes([], panel([morosoEjemplo({ contrato_id: 'b' })]), [
      pago('b', '2031-03'),
      pago('b', '2031-04'),
      // Un abono al saldo de antes no es de ningún mes.
      pago('b', '2031-05', 'SALDO_ANTERIOR'),
    ]);
    expect([...atentos[0].meses].sort()).toEqual([
      ['2031-03-01', 'debe'],
      ['2031-04-01', 'revision'],
    ]);
    expect(mesesDePisos(atentos, 5)).toEqual(['2031-03-01', '2031-04-01']);
    expect(mesesDePisos(atentos, 1)).toEqual(['2031-04-01']);
  });

  it('si el Panel no trae a todos los que deben, de los demás habla su contrato: nadie en mora sale «Al día»', () => {
    const { atentos, alDia } = pisosDeMesAMes(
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
      const { alDia } = pisosDeMesAMes([contrato('a')], conPanel, porRevisar);
      expect(alDia[0].estado).toBeNull();
    }
  });

  it('un contrato cerrado sale solo si todavía debe', () => {
    const cerrados = [contrato('x', 'TERMINADO_ANTICIPADAMENTE'), contrato('y', 'TERMINADO_ANTICIPADAMENTE')];
    const { atentos, alDia } = pisosDeMesAMes(cerrados, panel([morosoEjemplo({ contrato_id: 'x' })]), []);
    expect(atentos.map((p) => p.contratoId)).toEqual(['x']);
    expect(alDia).toEqual([]);
  });

  it('si el Panel no trae el nombre, se dice la unidad y su dirección', () => {
    const { atentos } = pisosDeMesAMes([], panel([morosoEjemplo({ inquilino: null })]), []);
    expect(atentos[0]).toMatchObject({ nombre: 'Apto 202', unidad: 'Carrera 15 # 85-32' });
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
