import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { BarraInferiorTexto } from '../BarraInferiorTexto';
import { Ventana } from '../Ventana';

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
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const porId = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

describe('Ventana', () => {
  it.each(['pagado', 'revision', 'sinReportar', 'mora', 'libre'] as const)(
    'dibuja el estado %s',
    (estado) => {
      const raiz = montar(<Ventana estado={estado} />);
      expect(porId(raiz, `ventana-${estado}`).length).toBeGreaterThan(0);
      raiz.unmount();
    },
  );

  it('en revisión usa el patrón rayado, no un color liso', () => {
    const raiz = montar(<Ventana estado="revision" />);
    expect(raiz.root.findAll((n) => n.props.testID === 'rayado').length).toBeGreaterThan(0);
    raiz.unmount();
  });

  it('solo se lee si trae una etiqueta; si no, queda oculta al lector de pantalla', () => {
    const decorativa = montar(<Ventana estado="pagado" />);
    expect(porId(decorativa, 'ventana-pagado')[0].props.accessibilityElementsHidden).toBe(true);
    const conTexto = montar(<Ventana estado="pagado" accessibilityLabel="Pagado" />);
    expect(porId(conTexto, 'ventana-pagado')[0].props.accessibilityLabel).toBe('Pagado');
    decorativa.unmount();
    conTexto.unmount();
  });
});

describe('BarraInferiorTexto', () => {
  const pestanas = [
    { clave: 'panel', etiqueta: 'Panel' },
    { clave: 'pagos-arrendador', etiqueta: 'Pagos' },
  ];

  it('marca la activa, pone el contador en la insignia y selecciona por clave', () => {
    const alSeleccionar = jest.fn();
    const raiz = montar(
      <BarraInferiorTexto
        pestanas={pestanas}
        activa="panel"
        onSeleccionar={alSeleccionar}
        insignias={{ 'pagos-arrendador': 3 }}
      />,
    );
    const tabs = raiz.root.findAll((n) => n.props.accessibilityRole === 'tab' && n.props.onPress);
    expect(tabs).toHaveLength(2);
    expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
    expect(tabs[1].props.accessibilityLabel).toBe('Pagos, 3 pendientes');
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Panel', 'Pagos', '3']));
    expect(porId(raiz, 'insignia-pagos-arrendador')).toHaveLength(1);
    act(() => tabs[1].props.onPress());
    expect(alSeleccionar).toHaveBeenCalledWith('pagos-arrendador');
    raiz.unmount();
  });

  it('sin pendientes no escribe contador ni pinta la insignia', () => {
    const raiz = montar(
      <BarraInferiorTexto pestanas={pestanas} activa="panel" onSeleccionar={jest.fn()} />,
    );
    expect(textos(raiz)).toEqual(['Panel', 'Pagos']);
    expect(porId(raiz, 'insignia-pagos-arrendador')).toHaveLength(0);
    raiz.unmount();
  });
});
