// Quién sale en «Mes a mes» y en qué orden: lo dicen el Panel y los pagos por revisar del servidor.
import type { ContratoResumen } from '../../../../api/contratos';
import { morosoEjemplo } from '../../../../pruebas/datosPanel';
import { trazoOndas } from '../../PapelRecibo';
import { pisosDeMesAMes } from '../pisos';

const contrato = (id: string, estado = 'ACTIVO') =>
  ({
    id,
    estado,
    unidad: { id: `u-${id}`, nombre: `Apto ${id}` },
    inquilino: { id: `i-${id}`, nombre: `Persona ${id}` },
  }) as unknown as ContratoResumen;

describe('pisosDeMesAMes', () => {
  it('primero quienes deben (en el orden del Panel), luego los que tienen algo por revisar, y aparte los que van al día', () => {
    const { atentos, alDia } = pisosDeMesAMes(
      [contrato('a'), contrato('b'), contrato('c'), contrato('d')],
      [
        morosoEjemplo({ contrato_id: 'd', periodos: 3 }),
        morosoEjemplo({ contrato_id: 'b', periodos: 1 }),
      ],
      [{ contrato_id: 'c' }, { contrato_id: 'b' }],
    );
    expect(atentos.map((p) => [p.contratoId, p.meses])).toEqual([
      ['d', 3],
      ['b', 1],
      ['c', null],
    ]);
    expect(alDia.map((p) => p.contratoId)).toEqual(['a']);
  });

  it('un contrato cerrado sale solo si todavía debe', () => {
    const cerrados = [contrato('x', 'TERMINADO_ANTICIPADAMENTE'), contrato('y', 'TERMINADO_ANTICIPADAMENTE')];
    const { atentos, alDia } = pisosDeMesAMes(cerrados, [morosoEjemplo({ contrato_id: 'x' })], []);
    expect(atentos.map((p) => p.contratoId)).toEqual(['x']);
    expect(alDia).toEqual([]);
  });

  it('si el Panel no trae el nombre, se dice la unidad y su dirección', () => {
    const { atentos } = pisosDeMesAMes([], [morosoEjemplo({ inquilino: null })], []);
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
