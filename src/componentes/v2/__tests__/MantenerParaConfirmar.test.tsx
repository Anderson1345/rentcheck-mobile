import { StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { MantenerParaConfirmar } from '../MantenerParaConfirmar';

function montar(props: Partial<React.ComponentProps<typeof MantenerParaConfirmar>> = {}) {
  const onConfirmar = jest.fn();
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(
      <MantenerParaConfirmar
        titulo="Mantén para avisar que no renuevas"
        accessibilityLabel="Mantén presionado para avisar que no renuevas"
        onConfirmar={onConfirmar}
        {...props}
      />,
    );
  });
  return { raiz, onConfirmar };
}

const boton = (raiz: ReactTestRenderer) =>
  raiz.root.find(
    (n) => n.props.testID === 'mantener-para-confirmar' && typeof n.props.onPressIn === 'function',
  );
const relleno = (raiz: ReactTestRenderer) =>
  raiz.root.find(
    (n) => typeof n.type === 'string' && n.props.testID === 'mantener-para-confirmar-relleno',
  );
const anchoRelleno = (raiz: ReactTestRenderer) =>
  String(StyleSheet.flatten(relleno(raiz).props.style).width);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('MantenerParaConfirmar', () => {
  it('confirma una sola vez al completar el tiempo y deja el botón completo', () => {
    const { raiz, onConfirmar } = montar();
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1000));
    expect(onConfirmar).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(600));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(anchoRelleno(raiz)).toBe('100%');
    act(() => jest.advanceTimersByTime(3000));
    act(() => boton(raiz).props.onPressOut());
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(anchoRelleno(raiz)).toBe('100%');
    raiz.unmount();
  });

  it('si se suelta antes, se reinicia y no confirma', () => {
    const { raiz, onConfirmar } = montar();
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(800));
    expect(parseFloat(anchoRelleno(raiz))).toBeGreaterThan(30);
    act(() => boton(raiz).props.onPressOut());
    expect(anchoRelleno(raiz)).toBe('0%');
    act(() => jest.advanceTimersByTime(5000));
    expect(onConfirmar).not.toHaveBeenCalled();
    // Y se puede volver a intentar desde cero.
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });

  it('respeta la duración indicada', () => {
    const { raiz, onConfirmar } = montar({ duracionMs: 3000 });
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(2500));
    expect(onConfirmar).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(600));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });

  it('ofrece la acción accesible «activate» que confirma sin mantener', () => {
    const { raiz, onConfirmar } = montar();
    const b = boton(raiz);
    expect(b.props.accessibilityActions).toEqual([expect.objectContaining({ name: 'activate' })]);
    act(() => b.props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    act(() => b.props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });

  it('al cambiar «reinicio» vuelve a quedar vacío y listo para otra vez', () => {
    const onConfirmar = jest.fn();
    let raiz!: ReactTestRenderer;
    const elemento = (reinicio: number) => (
      <MantenerParaConfirmar
        titulo="Mantén"
        accessibilityLabel="Mantén presionado"
        onConfirmar={onConfirmar}
        reinicio={reinicio}
      />
    );
    act(() => {
      raiz = create(elemento(0));
    });
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    expect(anchoRelleno(raiz)).toBe('100%');

    act(() => raiz.update(elemento(1)));
    expect(anchoRelleno(raiz)).toBe('0%');
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    expect(onConfirmar).toHaveBeenCalledTimes(2);
    raiz.unmount();
  });

  it('deshabilitado no confirma', () => {
    const { raiz, onConfirmar } = montar({ deshabilitado: true });
    act(() => boton(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(2000));
    act(() => boton(raiz).props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).not.toHaveBeenCalled();
    raiz.unmount();
  });
});
