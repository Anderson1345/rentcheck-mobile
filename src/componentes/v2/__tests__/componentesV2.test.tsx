import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { Ventana } from '../Ventana';

function montar(elemento: React.ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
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
