import * as Clipboard from 'expo-clipboard';
import type { ReactElement } from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { TarjetaLlave } from '../TarjetaLlave';
import { vibrarSeleccion } from '../vibrar';

jest.mock('../vibrar', () => ({
  vibrarSeleccion: jest.fn(),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const boton = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel === etiqueta &&
      typeof n.props.onPress === 'function',
  );
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const estiloDe = (raiz: ReactTestRenderer, id: string) =>
  StyleSheet.flatten(nativo(raiz, id)[0].props.style) as ViewStyle;

beforeEach(() => {
  jest.clearAllMocks();
  (Clipboard.setStringAsync as jest.Mock).mockReset().mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

describe('TarjetaLlave', () => {
  it('muestra la llave y el titular, y copia al portapapeles', async () => {
    const raiz = montar(<TarjetaLlave llave="300 000 0000" titular="Marta Ríos" />);
    expect(textos(raiz)).toEqual(
      expect.arrayContaining(['Llave Bre-B', '300 000 0000', 'Marta Ríos', 'Copiar la llave']),
    );
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('300 000 0000');
    expect(textos(raiz)).toContain('Llave copiada');
    expect(vibrarSeleccion).toHaveBeenCalledTimes(1);
  });

  it('el botón de copiar mide al menos 48 dp', () => {
    const raiz = montar(<TarjetaLlave testID="llave" llave="1" titular="R" />);
    expect(estiloDe(raiz, 'llave-copiar').minHeight).toBeGreaterThanOrEqual(48);
  });

  it('si no puede copiar, lo dice y no marca «Copiada»', async () => {
    (Clipboard.setStringAsync as jest.Mock).mockRejectedValue(new Error('no'));
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" />);
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    expect(textos(raiz)).toContain('No pudimos copiar la llave.');
    expect(textos(raiz)).not.toContain('Llave copiada');
  });

  it('la ceja se puede cambiar', () => {
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" ceja="Código de acceso" />);
    expect(textos(raiz)).toContain('Código de acceso');
    expect(textos(raiz)).not.toContain('Llave Bre-B');
  });

  it('puede ir sin «Copiar» (la tarjeta de Cuenta)', () => {
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" conCopiar={false} />);
    expect(textos(raiz)).not.toContain('Copiar la llave');
  });

  it('con otra llave vuelve a ofrecer «Copiar»', async () => {
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" />);
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    act(() => raiz.update(<TarjetaLlave llave="999" titular="Marta" />));
    expect(textos(raiz)).toContain('Copiar la llave');
  });
});
