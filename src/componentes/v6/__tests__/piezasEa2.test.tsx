// Las piezas de EA2: qué se lee, qué se toca y cómo se acomodan a 360 dp y con letra 1,6.
import type { ReactElement } from 'react';
import { Dimensions, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AntesYDespues } from '../AntesYDespues';
import { CuentaPorMeses } from '../CuentaPorMeses';
import { EscaleraDeCuotas, type Escalon } from '../EscaleraDeCuotas';
import { EsperaRespuesta } from '../EsperaRespuesta';

jest.mock('../useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const conLetra = (fontScale: number) => {
  const medidas = { width: 360, height: 740, scale: 3, fontScale };
  Dimensions.set({ window: medidas, screen: medidas });
};
beforeEach(() => conLetra(1));
afterEach(() => Dimensions.set(original));

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(<View>{elemento}</View>);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

describe('EscaleraDeCuotas', () => {
  const cuotas = (n: number, estado?: Escalon['estado']): Escalon[] =>
    Array.from({ length: n }, (_, i) => ({
      clave: String(i),
      etiqueta: 'ene',
      descripcion: `Cuota ${i + 1}`,
      estado,
    }));
  const alto = (n: unknown) =>
    (StyleSheet.flatten((n as { props: { style: ViewStyle } }).props.style) as ViewStyle).height as number;
  const altos = (raiz: ReactTestRenderer) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && /^escalon-/.test(n.props.testID ?? ''))
      .map((n) => alto(n.children[0]));

  it('cada cuota es más baja que la anterior, también con 24', () => {
    for (const n of [2, 6, 24]) {
      const h = altos(montar(<EscaleraDeCuotas cuotas={cuotas(n)} />));
      expect(h).toHaveLength(n);
      expect(h.every((x, i) => i === 0 || x < h[i - 1])).toBe(true);
      expect(Math.min(...h)).toBeGreaterThan(20);
    }
  });

  it('el estado va dicho, no solo pintado', () => {
    const raiz = montar(<EscaleraDeCuotas cuotas={cuotas(1, 'VENCIDO')} />);
    expect(nativo(raiz, 'escalon-1')[0].props.accessibilityLabel).toBe('Cuota 1, vencida');
  });

  it('con letra grande van de a cuatro por fila; sin cuotas no hay nada', () => {
    conLetra(1.6);
    const raiz = montar(<EscaleraDeCuotas cuotas={cuotas(6)} />);
    expect(nativo(raiz, 'escalera-cuotas')[0].children).toHaveLength(2);
    expect(textos(montar(<EscaleraDeCuotas cuotas={[]} />))).toEqual([]);
  });
});

describe('AntesYDespues', () => {
  it('si falta un lado lo dice y no inventa fecha', () => {
    const raiz = montar(
      <AntesYDespues
        zona="Cocina"
        antes={{ id: 'a', url: null, fecha: '1 de junio de 2026' }}
        despues={null}
        onRenovar={jest.fn()}
      />,
    );
    expect(textos(raiz)).toEqual(
      expect.arrayContaining(['Al entregar', '1 de junio de 2026', 'No hay foto', 'Al devolver']),
    );
    expect(textos(raiz).filter((t) => / de 20\d\d$/.test(t))).toHaveLength(1);
  });
});

it('CuentaPorMeses: cada renglón se oye completo', () => {
  const raiz = montar(
    <CuentaPorMeses renglones={[{ clave: '1', mes: 'Enero', cambio: 'En vez de $1.300.000', valor: '$1.000.000' }]} />,
  );
  expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Enero, $1.000.000, En vez de $1.300.000')).not.toHaveLength(0);
});

describe('EsperaRespuesta', () => {
  it('a quien propuso nunca le ofrece responder, aunque se lo pasen', () => {
    const retirar = jest.fn();
    const raiz = montar(
      <EsperaRespuesta dibujo="monedas" mio otra="Diana" que="Pagar $90.000" onResponder={jest.fn()} onRetirar={retirar} />,
    );
    expect(textos(raiz)).toEqual(['Falta que Diana responda', 'Pagar $90.000', 'Retirar']);
    act(() => raiz.root.find((n) => n.props.testID === 'espera-respuesta-retirar' && n.props.onPress).props.onPress());
    expect(retirar).toHaveBeenCalledTimes(1);
  });
  it('a la otra persona, solo responder', () => {
    const raiz = montar(
      <EsperaRespuesta dibujo="monedas" mio={false} otra="Rodrigo" que="Pagar $90.000" onResponder={jest.fn()} onRetirar={jest.fn()} />,
    );
    expect(textos(raiz)).toEqual(['Rodrigo espera tu respuesta', 'Pagar $90.000', 'Responder']);
  });
});
