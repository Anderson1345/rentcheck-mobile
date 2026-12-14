import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import Galeria from '../../../../app/(auth)/galeria-v5';
import Bienvenida from '../../../../app/(auth)/index';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  Redirect: ({ href }: { href: string }) => {
    const { Text: Texto } = jest.requireActual('react-native');
    return <Texto>{`redirige:${href}`}</Texto>;
  },
}));
jest.mock('../../../sesion/SesionProvider', () => ({ useSesion: () => ({ aviso: null }) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const entorno = globalThis as unknown as { __DEV__: boolean };
const DEV_ORIGINAL = entorno.__DEV__;

async function montar(elemento: ReactElement): Promise<ReactTestRenderer> {
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const boton = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  )[0];
const nativos = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

beforeEach(() => mockPush.mockReset());
afterEach(() => {
  entorno.__DEV__ = DEV_ORIGINAL;
});

describe('Galería v5', () => {
  it('muestra todas las piezas', async () => {
    const raiz = await montar(<Galeria />);
    const visibles = textos(raiz);
    for (const seccion of [
      'Textos',
      'Ventanas',
      'Fila de cola',
      'Fila de cuaderno',
      'Segmento',
      'Papel y sellos',
      'Mesa de captura',
      'Llave Bre-B',
      'Franja de foto',
      'Botones',
      'Aviso de emergencia',
      'Estado vacío',
      'Sin conexión',
      'Conectando',
      'Barra inferior',
      'Vibración',
    ]) {
      expect(visibles).toContain(seccion);
    }
    for (const sello of ['PAGADO', 'ABONO', 'RECHAZADO', 'REGISTRADO']) {
      expect(visibles).toContain(sello);
    }
  });

  it('cambia el estado de la ventana de prueba', async () => {
    const raiz = await montar(<Galeria />);
    expect(textos(raiz)).toContain('Ahora: en revisión');
    await act(async () => boton(raiz, 'Cambiar el estado').props.onPress());
    expect(textos(raiz)).toContain('Ahora: pagado');
  });

  it('vuelve a poner el sello', async () => {
    const raiz = await montar(<Galeria />);
    expect(textos(raiz)).toContain('Puesto 1 vez');
    await act(async () => boton(raiz, 'Volver a poner el sello').props.onPress());
    expect(textos(raiz)).toContain('Puesto 2 veces');
    expect(nativos(raiz, 'sello-animado')).toHaveLength(1);
  });

  it('expande una fila del cuaderno y copia la llave', async () => {
    const raiz = await montar(<Galeria />);
    expect(textos(raiz)).not.toContain('Detalle de noviembre');
    await act(async () => boton(raiz, 'Noviembre: Pagado, $ 1.850.000').props.onPress());
    expect(textos(raiz)).toContain('Detalle de noviembre');
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    expect(textos(raiz)).toContain('Copiada');
  });

  it('fuera de desarrollo la ruta lleva a la entrada', async () => {
    entorno.__DEV__ = false;
    const raiz = await montar(<Galeria />);
    expect(textos(raiz)).toEqual(['redirige:/']);
  });
});

describe('enlace «Galería v5» en la bienvenida', () => {
  it('en desarrollo abre la galería', async () => {
    entorno.__DEV__ = true;
    const raiz = await montar(<Bienvenida />);
    const enlace = raiz.root.find(
      (n) =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        n.findAll((h) => h.props.children === 'Galería v5').length > 0,
    );
    await act(async () => enlace.props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/galeria-v5');
  });

  it('fuera de desarrollo no existe', async () => {
    entorno.__DEV__ = false;
    const raiz = await montar(<Bienvenida />);
    expect(textos(raiz)).not.toContain('Galería v5');
  });
});
