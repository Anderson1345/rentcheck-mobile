// Los tres tramos de la barra del Inicio v5: reparten exactamente lo esperado.
import { tramosDeRecaudo } from '../recaudo';

const recaudo = (esperado: number, aprobado: number, revision: number, sin: number) => ({
  esperado_centavos: esperado,
  aprobado_centavos: aprobado,
  en_revision_centavos: revision,
  sin_reportar_centavos: sin,
  contratos: 1,
});

describe('tramosDeRecaudo', () => {
  it.each([
    [recaudo(1_117_395_000, 255_000_000, 130_000_000, 732_395_000), [255_000_000, 130_000_000, 732_395_000]],
    // Se aprobó de más: el primer tramo no pasa de lo esperado.
    [recaudo(1000, 1500, 200, 0), [1000, 0, 0]],
    // Lo que hay en revisión no cabe en lo que falta.
    [recaudo(1000, 800, 500, 0), [800, 200, 0]],
    [recaudo(1000, 0, 0, 1000), [0, 0, 1000]],
  ])('%o suma el esperado', (r, esperado) => {
    const t = tramosDeRecaudo(r)!;
    expect([t.aprobado, t.enRevision, t.sinReportar]).toEqual(esperado);
    expect(t.aprobado + t.enRevision + t.sinReportar).toBe(r.esperado_centavos);
  });

  it('sin recaudo esperado no hay barra', () => {
    expect(tramosDeRecaudo(recaudo(0, 0, 0, 0))).toBeNull();
  });
});
