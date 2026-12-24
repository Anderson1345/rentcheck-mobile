// Marco de las pantallas: scroll sin barra visible, acción fija fuera del scroll, arrastrar para refrescar y volver
// con respaldo.
import { ScrollView, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { Pantalla } from '../Pantalla';

const mockRouter = { canGoBack: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

beforeEach(() => jest.clearAllMocks());

function PantallaDePrueba(extra: object) {
  const volver = useVolver('/panel');
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Título" onVolver={volver} />} {...extra}>
      <Text>Cuerpo</Text>
    </Pantalla>
  );
}

function montar(extra: object = {}): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(
      <PantallaDePrueba {...extra} />,
    );
  });
  return raiz;
}
const volver = (raiz: ReactTestRenderer) =>
  act(() =>
    raiz.root
      .findAll(
        (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === 'Volver',
      )[0]
      .props.onPress(),
  );

describe('Pantalla', () => {
  it('título como encabezado y scroll sin barra visible', () => {
    const raiz = montar();
    expect(raiz.root.findByType(ScrollView).props.showsVerticalScrollIndicator).toBe(false);
    expect(
      raiz.root.findAll(
        (n) => n.props.accessibilityRole === 'header' && n.props.children === 'Título',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('sin pie no hay barra fija; con pie, va fuera del scroll', () => {
    expect(montar().root.findAllByProps({ testID: 'accion-fija' })).toHaveLength(0);
    const raiz = montar({ pie: <Text>Enviar comprobante</Text> });
    const barra = raiz.root.findByProps({ testID: 'accion-fija' });
    expect(barra.findAllByType(Text).map((t) => t.props.children)).toEqual(['Enviar comprobante']);
    expect(raiz.root.findByType(ScrollView).findAllByProps({ testID: 'accion-fija' })).toHaveLength(
      0,
    );
  });

  it('conserva el arrastrar para refrescar', () => {
    const alRefrescar = jest.fn();
    const raiz = montar({ onRefrescar: alRefrescar });
    raiz.root.findByType(ScrollView).props.refreshControl.props.onRefresh();
    expect(alRefrescar).toHaveBeenCalledTimes(1);
  });

  it('volver regresa; si se llegó por un enlace directo, va al respaldo', () => {
    const raiz = montar();
    mockRouter.canGoBack.mockReturnValue(true);
    volver(raiz);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    mockRouter.canGoBack.mockReturnValue(false);
    volver(raiz);
    expect(mockRouter.replace).toHaveBeenCalledWith('/panel');
  });
});
