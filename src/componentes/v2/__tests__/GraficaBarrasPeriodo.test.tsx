// GraficaBarrasPeriodo (RD2): la escala sale de los datos (tope redondo, línea guía a la mitad), lo aprobado
// va en ámbar, lo que está en revisión rayado y apilado, lo esperado como contorno; el mes en curso lleva «*»
// y tocar una barra la selecciona. Solo se dibuja lo que se entrega.
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import {
  altoDeBarra,
  leyendaDeUnidad,
  rotuloDeEscala,
  topeDeEscala,
  unidadDeEscala,
} from '../escalaGrafica';
import { type BarraPeriodo, GraficaBarrasPeriodo } from '../GraficaBarrasPeriodo';

jest.mock('../useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

const MILLON = 100_000_000;
const millones = (n: number) => Math.round(n * MILLON);

describe('escalaGrafica', () => {
  it.each([
    [0, millones(1)],
    [-5, millones(1)],
    [Number.NaN, millones(1)],
    [millones(1), millones(1)],
    [millones(1.1), millones(1.2)],
    [millones(5.85), millones(6)],
    [millones(10.1), millones(12)],
    [millones(19.4), millones(20)],
    [millones(152.6), millones(200)],
    [millones(0.45), millones(0.5)],
  ])('el tope de %s centavos es %s (el menor redondo que no queda por debajo)', (maximo, esperado) => {
    expect(topeDeEscala(maximo)).toBe(esperado);
  });

  it('el tope nunca queda por debajo del máximo', () => {
    for (const m of [1, 99, 123_456, millones(2.01), millones(7.9), millones(99.9)]) {
      expect(topeDeEscala(m)).toBeGreaterThanOrEqual(m);
    }
  });

  it('millones desde el millón; por debajo, miles', () => {
    expect(unidadDeEscala(millones(1))).toBe('millones');
    expect(unidadDeEscala(millones(0.5))).toBe('miles');
    expect(leyendaDeUnidad('millones')).toBe('Millones de pesos · COP');
    expect(leyendaDeUnidad('miles')).toBe('Miles de pesos · COP');
  });

  it('los rótulos usan coma decimal y puntos de miles, sin ceros sobrantes', () => {
    expect(rotuloDeEscala(millones(15), 'millones')).toBe('15');
    expect(rotuloDeEscala(millones(2.5), 'millones')).toBe('2,5');
    expect(rotuloDeEscala(millones(0.75), 'millones')).toBe('0,75');
    expect(rotuloDeEscala(millones(1500), 'millones')).toBe('1.500');
    expect(rotuloDeEscala(50_000_000, 'miles')).toBe('500');
  });

  it('el alto es proporcional al tope, nunca negativo ni mayor que la zona', () => {
    expect(altoDeBarra(millones(5), millones(10), 160)).toBe(80);
    expect(altoDeBarra(millones(20), millones(10), 160)).toBe(160);
    expect(altoDeBarra(0, millones(10), 160)).toBe(0);
    expect(altoDeBarra(-1, millones(10), 160)).toBe(0);
    expect(altoDeBarra(millones(5), 0, 160)).toBe(0);
  });
});

const barra = (clave: string, extra: Partial<BarraPeriodo> = {}): BarraPeriodo => ({
  clave,
  etiqueta: clave.slice(5),
  aprobadoCentavos: millones(4),
  descripcion: `Mes ${clave}`,
  ...extra,
});

function montar(barras: BarraPeriodo[], seleccionada: string | null = null, extra = {}) {
  const onSeleccionar = jest.fn();
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(
      <GraficaBarrasPeriodo
        barras={barras}
        seleccionada={seleccionada}
        onSeleccionar={onSeleccionar}
        {...extra}
      />,
    );
  });
  return { raiz, onSeleccionar };
}
const nodos = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);
const textos = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
const estilo = (n: { props: { style?: unknown } }) =>
  Object.assign({}, ...[n.props.style].flat(5).filter(Boolean)) as Record<string, unknown>;

describe('GraficaBarrasPeriodo', () => {
  it('una barra por mes, con su descripción accesible y su estado seleccionado', () => {
    const { raiz } = montar([barra('2026-10'), barra('2026-11'), barra('2026-12')], '2026-11');
    const barras = raiz.root.findAll(
      (n) => n.props.testID === 'barra-periodo' && typeof n.props.onPress === 'function',
    );
    expect(barras.map((b) => b.props.accessibilityLabel)).toEqual([
      'Mes 2026-10',
      'Mes 2026-11',
      'Mes 2026-12',
    ]);
    expect(barras.map((b) => b.props.accessibilityState.selected)).toEqual([false, true, false]);
    raiz.unmount();
  });

  it('tocar una barra llama a onSeleccionar con su clave', () => {
    const { raiz, onSeleccionar } = montar([barra('2026-10'), barra('2026-11')]);
    const segunda = raiz.root.findAll(
      (n) => n.props.testID === 'barra-periodo' && typeof n.props.onPress === 'function',
    )[1];
    act(() => segunda.props.onPress());
    expect(onSeleccionar).toHaveBeenCalledWith('2026-11');
    raiz.unmount();
  });

  it('el mes en curso lleva «*» y la seleccionada se resalta en ámbar', () => {
    const { raiz } = montar(
      [barra('2026-11', { etiqueta: 'Nov' }), barra('2026-12', { etiqueta: 'Dic', enCurso: true })],
      '2026-12',
    );
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Nov', 'Dic*']));
    const [noSel, sel] = nodos(raiz, 'barra-aprobado');
    expect(estilo(sel).backgroundColor).not.toBe(estilo(noSel).backgroundColor);
    raiz.unmount();
  });

  it('la escala sale de los datos: tope redondo, mitad y unidad', () => {
    const { raiz } = montar([barra('2026-11', { aprobadoCentavos: millones(5.85) })]);
    expect(nodos(raiz, 'rotulo-escala-tope')[0].props.children).toBe('6');
    expect(nodos(raiz, 'rotulo-escala-mitad')[0].props.children).toBe('3');
    expect(textos(raiz)).toContain('Millones de pesos · COP');
    raiz.unmount();
  });

  it('las barras son proporcionales al tope (la de 3 es la mitad de la de 6)', () => {
    const { raiz } = montar([
      barra('2026-10', { aprobadoCentavos: millones(6) }),
      barra('2026-11', { aprobadoCentavos: millones(3) }),
    ]);
    const [a, b] = nodos(raiz, 'barra-aprobado').map((n) => estilo(n).height as number);
    expect(a).toBe(160);
    expect(b).toBe(80);
    raiz.unmount();
  });

  it('con «en revisión» y «esperado» los dibuja y los nombra en la leyenda', () => {
    const { raiz } = montar([
      barra('2026-12', {
        aprobadoCentavos: millones(4),
        enRevisionCentavos: millones(2),
        esperadoCentavos: millones(8),
        enCurso: true,
      }),
    ]);
    expect(nodos(raiz, 'barra-esperado')).toHaveLength(1);
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Aprobado', 'En revisión', 'Esperado']));
    raiz.unmount();
  });

  it('sin esos datos no inventa nada: ni tramos ni leyenda de «En revisión» y «Esperado»', () => {
    const { raiz } = montar([barra('2026-10'), barra('2026-11')]);
    expect(nodos(raiz, 'barra-esperado')).toHaveLength(0);
    const t = textos(raiz);
    expect(t).toContain('Aprobado');
    expect(t).not.toContain('En revisión');
    expect(t).not.toContain('Esperado');
    raiz.unmount();
  });

  it('sin datos (todo en cero) la escala se ve igual: tope de un millón y barras de alto 0', () => {
    const { raiz } = montar([barra('2026-11', { aprobadoCentavos: 0 })]);
    expect(nodos(raiz, 'rotulo-escala-tope')[0].props.children).toBe('1');
    expect(estilo(nodos(raiz, 'barra-aprobado')[0]).height).toBe(0);
    raiz.unmount();
  });

  it('cabeza con la nota de la derecha', () => {
    const { raiz } = montar([barra('2026-11')], null, { notaDerecha: 'Corte 3 dic. 2026' });
    expect(textos(raiz)).toContain('Corte 3 dic. 2026');
    raiz.unmount();
  });
});
