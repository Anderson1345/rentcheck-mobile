import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { DeslizarParaConfirmar } from '../DeslizarParaConfirmar';

// Sin medida de la pista (onLayout), el recorrido es el de respaldo: 284 dp y el umbral, el 85 %.
const RECORRIDO = 284;
const UMBRAL = RECORRIDO * 0.85;

const evento = (pageX: number) => ({ nativeEvent: { pageX } });

function montar(props: Partial<React.ComponentProps<typeof DeslizarParaConfirmar>> = {}) {
  const onConfirmar = jest.fn();
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(
      <DeslizarParaConfirmar
        texto="Desliza para aprobar"
        accessibilityLabel="Aprobar el pago"
        onConfirmar={onConfirmar}
        {...props}
      />,
    );
  });
  return { raiz, onConfirmar };
}

const perilla = (raiz: ReactTestRenderer) =>
  raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === 'deslizar-para-confirmar-perilla');

/** Arrastra la llave desde 0 hasta `distancia` y la suelta. */
function arrastrar(raiz: ReactTestRenderer, distancia: number, soltar = true) {
  const p = perilla(raiz);
  act(() => p.props.onResponderGrant(evento(20)));
  act(() => p.props.onResponderMove(evento(20 + distancia)));
  if (soltar) act(() => p.props.onResponderRelease(evento(20 + distancia)));
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('DeslizarParaConfirmar', () => {
  it('no confirma si se suelta antes del umbral', () => {
    const { raiz, onConfirmar } = montar();
    arrastrar(raiz, UMBRAL - 20);
    act(() => jest.runOnlyPendingTimers());
    expect(onConfirmar).not.toHaveBeenCalled();
    raiz.unmount();
  });

  it('vuelve al inicio al soltar antes del umbral y se puede intentar de nuevo', () => {
    const { raiz, onConfirmar } = montar();
    arrastrar(raiz, 100);
    act(() => jest.advanceTimersByTime(500));
    // Si la llave no hubiera vuelto a 0, este segundo arrastre se sumaría al anterior (100 + 150) y pasaría el umbral.
    arrastrar(raiz, 150);
    expect(onConfirmar).not.toHaveBeenCalled();
    arrastrar(raiz, RECORRIDO);
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });

  it('confirma exactamente una vez al pasar el umbral, aunque se siga arrastrando', () => {
    const { raiz, onConfirmar } = montar();
    arrastrar(raiz, RECORRIDO);
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    arrastrar(raiz, RECORRIDO);
    act(() => perilla(raiz).props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });

  it('un toque sin arrastrar no confirma', () => {
    const { raiz, onConfirmar } = montar();
    const p = perilla(raiz);
    act(() => p.props.onResponderGrant(evento(20)));
    act(() => p.props.onResponderRelease(evento(20)));
    expect(onConfirmar).not.toHaveBeenCalled();
    raiz.unmount();
  });

  it('ofrece la acción accesible «activate» y con ella confirma sin arrastrar', () => {
    const { raiz, onConfirmar } = montar();
    const p = perilla(raiz);
    expect(p.props.accessibilityActions).toEqual([
      expect.objectContaining({ name: 'activate' }),
    ]);
    expect(p.props.accessibilityLabel).toBe('Aprobar el pago');
    act(() => p.props.onAccessibilityAction({ nativeEvent: { actionName: 'otra' } }));
    expect(onConfirmar).not.toHaveBeenCalled();
    act(() => p.props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });

  it('deshabilitado no responde al gesto ni a la acción accesible', () => {
    const { raiz, onConfirmar } = montar({ deshabilitado: true });
    const p = perilla(raiz);
    expect(p.props.onStartShouldSetResponder()).toBe(false);
    arrastrar(raiz, RECORRIDO);
    act(() => p.props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).not.toHaveBeenCalled();
    raiz.unmount();
  });

  it('al cambiar «reinicio» vuelve a poder confirmar', () => {
    const onConfirmar = jest.fn();
    let raiz!: ReactTestRenderer;
    const elemento = (reinicio: number) => (
      <DeslizarParaConfirmar
        texto="Desliza"
        accessibilityLabel="Aprobar"
        onConfirmar={onConfirmar}
        reinicio={reinicio}
      />
    );
    act(() => {
      raiz = create(elemento(0));
    });
    arrastrar(raiz, RECORRIDO);
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(perilla(raiz).props.onStartShouldSetResponder()).toBe(false);

    act(() => raiz.update(elemento(1)));
    expect(perilla(raiz).props.onStartShouldSetResponder()).toBe(true);
    arrastrar(raiz, RECORRIDO);
    expect(onConfirmar).toHaveBeenCalledTimes(2);
    raiz.unmount();
  });
});
