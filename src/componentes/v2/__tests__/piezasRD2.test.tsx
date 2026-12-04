// Piezas v2 de RD2: CifraAnimada (cuenta y respeta «reducir movimiento»), HojaInferior (hoja con velo y
// cierre), EsqueletoV2, VolverV2 y la etiqueta accesible opcional de PestanasTexto.
import { Modal } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { CifraAnimada } from '../CifraAnimada';
import { EsqueletoV2 } from '../EsqueletoV2';
import { HojaInferior } from '../HojaInferior';
import { PestanasTexto } from '../PestanasTexto';
import { TextoV2 } from '../TextoV2';
import { VolverV2 } from '../VolverV2';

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

describe('CifraAnimada', () => {
  it('cuenta desde cero hasta el valor final (con frenado) y se detiene', () => {
    const raiz = montar(<CifraAnimada centavos={585_000_000} duracionMs={1000} />);
    expect(textos(raiz)).toEqual(['$ 0']);
    act(() => jest.advanceTimersByTime(520));
    const medio = textos(raiz)[0];
    expect(medio).not.toBe('$ 0');
    expect(medio).not.toBe('$ 5.850.000');
    act(() => jest.advanceTimersByTime(600));
    expect(textos(raiz)).toEqual(['$ 5.850.000']);
    act(() => jest.advanceTimersByTime(2000));
    expect(textos(raiz)).toEqual(['$ 5.850.000']);
    raiz.unmount();
  });

  it('el lector de pantalla lee siempre el valor final, nunca los números intermedios', () => {
    const raiz = montar(<CifraAnimada centavos={585_000_000} />);
    const cifra = raiz.root.find((n) => n.props.testID === 'cifra-animada' && typeof n.type === 'string');
    expect(cifra.props.accessibilityLabel).toBe('$ 5.850.000');
    act(() => jest.advanceTimersByTime(300));
    expect(cifra.props.accessibilityLabel).toBe('$ 5.850.000');
    raiz.unmount();
  });

  it('con «reducir movimiento» muestra el valor final de una vez', () => {
    mockReducir = true;
    const raiz = montar(<CifraAnimada centavos={585_000_000} />);
    expect(textos(raiz)).toEqual(['$ 5.850.000']);
    raiz.unmount();
  });

  it('si el valor cambia, continúa desde donde estaba (no desde cero)', () => {
    const raiz = montar(<CifraAnimada centavos={100_000_000} duracionMs={400} />);
    act(() => jest.advanceTimersByTime(800));
    expect(textos(raiz)).toEqual(['$ 1.000.000']);
    act(() => raiz.update(<CifraAnimada centavos={200_000_000} duracionMs={400} />));
    act(() => jest.advanceTimersByTime(40));
    const valor = Number(textos(raiz)[0].replace(/\D/g, ''));
    expect(valor).toBeGreaterThanOrEqual(1_000_000);
    act(() => jest.advanceTimersByTime(800));
    expect(textos(raiz)).toEqual(['$ 2.000.000']);
    raiz.unmount();
  });
});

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
        <HojaInferior visible={false} onCerrar={jest.fn()} accessibilityLabel="Rechazar comprobante">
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
        .find((n) => n.props.testID === 'hoja-inferior-velo' && typeof n.props.onPress === 'function')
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

describe('VolverV2', () => {
  it('«← Pagos» con la etiqueta accesible «Volver a Pagos»; toca y vuelve', () => {
    const onPress = jest.fn();
    const raiz = montar(<VolverV2 titulo="Pagos" onPress={onPress} />);
    expect(textos(raiz)).toContain('← Pagos');
    const boton = raiz.root.find((n) => n.props.testID === 'volver' && typeof n.props.onPress === 'function');
    expect(boton.props.accessibilityLabel).toBe('Volver a Pagos');
    act(() => boton.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });
});

describe('PestanasTexto: etiqueta accesible opcional', () => {
  it('lee lo que dice etiquetaAccesible si existe y, si no, el texto visible', () => {
    const raiz = montar(
      <PestanasTexto
        pestanas={[
          { clave: 'a', etiqueta: 'Por revisar · 2', etiquetaAccesible: 'Por revisar, 2' },
          { clave: 'b', etiqueta: 'Aprobados' },
        ]}
        activa="a"
        onCambio={jest.fn()}
      />,
    );
    const pestanas = raiz.root.findAll(
      (n) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function',
    );
    expect(pestanas[0].props.accessibilityLabel).toBe('Por revisar, 2');
    expect(pestanas[1].props.accessibilityLabel).toBeUndefined();
    expect(pestanas[0].props.accessibilityState.selected).toBe(true);
    raiz.unmount();
  });
});
