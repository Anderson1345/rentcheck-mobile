import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AvisoEmergencia, TEXTO_EMERGENCIA } from '../AvisoEmergencia';
import { BarraSinConexion } from '../BarraSinConexion';
import { EstadoVacio } from '../EstadoVacio';

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

afterEach(() => jest.restoreAllMocks());

describe('AvisoEmergencia', () => {
  it('dice exactamente el texto del LEEME y se lee de una vez', () => {
    const exacto =
      '¿Huele a gas, hay fuego o se está inundando? Llama primero al 123, o al 164 si es gas.';
    expect(TEXTO_EMERGENCIA).toBe(exacto);
    const raiz = montar(<AvisoEmergencia />);
    // Un solo texto con la frase entera: el lector de pantalla no la parte.
    expect(raiz.root.findAllByType(Text).map((n) => n.props.children)).toEqual([exacto]);
  });
});

describe('EstadoVacio', () => {
  it('frase y acción', () => {
    const alPulsar = jest.fn();
    const raiz = montar(
      <EstadoVacio
        titulo="No hay comprobantes por revisar"
        detalle="Cuando un inquilino envíe uno, aparece aquí."
        accion={{ titulo: 'Ver pagos aprobados', onPress: alPulsar }}
      />,
    );
    expect(textos(raiz)).toEqual([
      'No hay comprobantes por revisar',
      'Cuando un inquilino envíe uno, aparece aquí.',
      'Ver pagos aprobados',
    ]);
    const accion = raiz.root.find(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function',
    );
    act(() => accion.props.onPress());
    expect(alPulsar).toHaveBeenCalled();
  });

  it('sin acción no hay botón', () => {
    const raiz = montar(<EstadoVacio titulo="Sin arreglos" />);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });
});

describe('BarraSinConexion', () => {
  it('avisa que no hay conexión como alerta', () => {
    const raiz = montar(<BarraSinConexion testID="sin" />);
    expect(textos(raiz)).toEqual(['Sin conexión. Revisa tu señal.']);
    expect(nativo(raiz, 'sin')[0].props.accessibilityRole).toBe('alert');
  });

  it('acepta el mensaje de quien la usa', () => {
    const raiz = montar(<BarraSinConexion mensaje="Sin conexión. Reintenta en un momento." />);
    expect(textos(raiz)).toEqual(['Sin conexión. Reintenta en un momento.']);
  });
});
