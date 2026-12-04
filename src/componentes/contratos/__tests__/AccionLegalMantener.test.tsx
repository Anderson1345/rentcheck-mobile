import { StyleSheet, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type { FaseAccion } from '../../../contratos/useAccionContrato';
import { v2 } from '../../../tema';
import { AccionLegalMantener } from '../AccionLegalMantener';
import { FilaAccionContrato } from '../FilaAccionContrato';

type Props = React.ComponentProps<typeof AccionLegalMantener>;

function montar(extra: Partial<Props> = {}) {
  const onConfirmar = jest.fn();
  let raiz!: ReactTestRenderer;
  const propiedades: Props = {
    explicacion: 'Esto no se puede deshacer.',
    titulo: 'Mantén para confirmar',
    accessibilityLabel: 'Mantén presionado para confirmar',
    fase: 'inactivo',
    onConfirmar,
    testID: 'gesto',
    ...extra,
  };
  act(() => {
    raiz = create(<AccionLegalMantener {...propiedades} />);
  });
  return { raiz, onConfirmar, propiedades };
}

const gesto = (raiz: ReactTestRenderer) =>
  raiz.root.find((n) => n.props.testID === 'gesto' && typeof n.props.onPressIn === 'function');
const textos = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('AccionLegalMantener (RD3-2)', () => {
  it('muestra el texto legal y NO confirma con un toque suelto', () => {
    const { raiz, onConfirmar } = montar();
    expect(textos(raiz)).toContain('Esto no se puede deshacer.');
    act(() => gesto(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(300));
    act(() => gesto(raiz).props.onPressOut());
    act(() => jest.advanceTimersByTime(3000));
    expect(onConfirmar).not.toHaveBeenCalled();
  });

  it('confirma una sola vez al mantener 1,5 s', () => {
    const { raiz, onConfirmar } = montar();
    act(() => gesto(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1400));
    expect(onConfirmar).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(200));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    act(() => jest.advanceTimersByTime(3000));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });

  it('con lector de pantalla, «activar» confirma sin esperar', () => {
    const { raiz, onConfirmar } = montar();
    act(() => gesto(raiz).props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
  });

  it('queda bloqueado mientras la acción se envía o se verifica', () => {
    for (const fase of ['enviando', 'verificando', 'incierto'] as FaseAccion[]) {
      const { raiz, onConfirmar } = montar({ fase });
      act(() => gesto(raiz).props.onPressIn());
      act(() => jest.advanceTimersByTime(2000));
      expect(onConfirmar).not.toHaveBeenCalled();
    }
  });

  it('si el servidor no aplicó la acción (vuelve a «inactivo»), el botón se reinicia y se puede repetir', () => {
    const { raiz, onConfirmar, propiedades } = montar();
    act(() => gesto(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    expect(onConfirmar).toHaveBeenCalledTimes(1);
    act(() => raiz.update(<AccionLegalMantener {...propiedades} fase="enviando" />));
    act(() => raiz.update(<AccionLegalMantener {...propiedades} fase="inactivo" />));
    act(() => gesto(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    expect(onConfirmar).toHaveBeenCalledTimes(2);
  });

  it('un reinicio externo (faltó un dato) devuelve el botón al inicio', () => {
    const { raiz, onConfirmar, propiedades } = montar();
    act(() => gesto(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    act(() => raiz.update(<AccionLegalMantener {...propiedades} reinicioExterno={1} />));
    act(() => gesto(raiz).props.onPressIn());
    act(() => jest.advanceTimersByTime(1600));
    expect(onConfirmar).toHaveBeenCalledTimes(2);
  });
});

describe('FilaAccionContrato (RD3-2)', () => {
  const color = (raiz: ReactTestRenderer, texto: string) =>
    StyleSheet.flatten(
      raiz.root.find((n) => typeof n.type === 'string' && n.props.children === texto).props.style,
    ).color;

  it('la acción con efecto legal va en ladrillo; la normal, en tinta; ambas se pulsan', () => {
    const alPulsar = jest.fn();
    let raiz!: ReactTestRenderer;
    act(() => {
      raiz = create(
        <View>
          <FilaAccionContrato titulo="Prorrogar contrato" onPress={alPulsar} />
          <FilaAccionContrato titulo="Solicitar terminación anticipada" tono="legal" onPress={alPulsar} />
        </View>,
      );
    });
    expect(color(raiz, 'Prorrogar contrato')).toBe(v2.colores.tinta);
    expect(color(raiz, 'Solicitar terminación anticipada')).toBe(v2.colores.ladrilloTexto);
    const filas = raiz.root.findAll(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function',
    );
    act(() => filas[0].props.onPress());
    expect(alPulsar).toHaveBeenCalledTimes(1);
  });
});
