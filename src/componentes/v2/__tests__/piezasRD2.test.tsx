// Piezas v2 de RD2: HojaInferior (hoja con velo y
// cierre) y EsqueletoV2.
import { Modal } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { EsqueletoV2 } from '../EsqueletoV2';
import { HojaInferior } from '../HojaInferior';
import { TextoV2 } from '../TextoV2';

let mockReducir = false;
jest.mock('../useReducirMovimiento', () => ({ useReducirMovimiento: () => mockReducir }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function montar(elemento: React.ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

beforeEach(() => {
  mockReducir = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('HojaInferior', () => {
  it('visible muestra su contenido con el nombre accesible; oculta no muestra nada', () => {
    const raiz = montar(
      <HojaInferior visible onCerrar={jest.fn()} accessibilityLabel="Rechazar comprobante">
        <TextoV2>Contenido</TextoV2>
      </HojaInferior>,
    );
    expect(textos(raiz)).toContain('Contenido');
    expect(
      raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === 'hoja-inferior').props
        .accessibilityLabel,
    ).toBe('Rechazar comprobante');
    act(() =>
      raiz.update(
        <HojaInferior
          visible={false}
          onCerrar={jest.fn()}
          accessibilityLabel="Rechazar comprobante"
        >
          <TextoV2>Contenido</TextoV2>
        </HojaInferior>,
      ),
    );
    expect(textos(raiz)).not.toContain('Contenido');
    raiz.unmount();
  });

  it('tocar el velo y el gesto «atrás» del sistema cierran', () => {
    const onCerrar = jest.fn();
    const raiz = montar(
      <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="Hoja">
        <TextoV2>Contenido</TextoV2>
      </HojaInferior>,
    );
    act(() =>
      raiz.root
        .find(
          (n) => n.props.testID === 'hoja-inferior-velo' && typeof n.props.onPress === 'function',
        )
        .props.onPress(),
    );
    expect(onCerrar).toHaveBeenCalledTimes(1);
    act(() => raiz.root.findByType(Modal).props.onRequestClose());
    expect(onCerrar).toHaveBeenCalledTimes(2);
    raiz.unmount();
  });

  it('sin «reducir movimiento» se desliza; con él aparece sin animación', () => {
    const hoja = () => (
      <HojaInferior visible onCerrar={jest.fn()} accessibilityLabel="Hoja">
        <TextoV2>x</TextoV2>
      </HojaInferior>
    );
    let raiz = montar(hoja());
    expect(raiz.root.findByType(Modal).props.animationType).toBe('slide');
    raiz.unmount();
    mockReducir = true;
    raiz = montar(hoja());
    expect(raiz.root.findByType(Modal).props.animationType).toBe('none');
    raiz.unmount();
  });
});

describe('EsqueletoV2', () => {
  it('es una barra de progreso «Cargando» con la cantidad de filas pedida', () => {
    const raiz = montar(<EsqueletoV2 filas={4} />);
    const marco = raiz.root.find(
      (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Cargando',
    );
    expect(marco.props.accessibilityRole).toBe('progressbar');
    expect(marco.children).toHaveLength(4);
    raiz.unmount();
  });
});
