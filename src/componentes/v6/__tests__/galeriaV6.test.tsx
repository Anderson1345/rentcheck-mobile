import type { ReactElement } from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import Galeria from '../../../../app/(auth)/galeria-v6';
import Bienvenida from '../../../../app/(auth)/index';

const mockPush = jest.fn();
// La bienvenida pregunta si hay portal; aquí no hay consultas.
jest.mock('../../../consultas/capacidades', () => ({ usePortalActivo: () => false }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  Redirect: ({ href }: { href: string }) => {
    const { Text: Texto } = jest.requireActual('react-native');
    return <Texto>{`redirige:${href}`}</Texto>;
  },
}));
jest.mock('../../../sesion/SesionProvider', () => ({ useSesion: () => ({ aviso: null }) }));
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

beforeEach(() => mockPush.mockReset());
afterEach(() => {
  entorno.__DEV__ = DEV_ORIGINAL;
});

describe('Galería v6', () => {
  it('muestra todas las piezas y responden', async () => {
    const raiz = await montar(<Galeria />);
    for (const seccion of [
      'Botones',
      'Escoger',
      'Listas',
      'Ventanas',
      'Lo primero',
      'Puertas',
      'Caras',
      'Respuestas puestas',
      'Buscar y lo que espera',
      'Cabeceras',
      'Dos versiones',
      'Factura cortada',
      'Acuerdos y propuestas',
      'Historia',
      'Sin datos y cargando',
      'Textos',
      'Dibujos',
      'Barra inferior',
    ]) {
      expect(textos(raiz)).toContain(seccion);
    }
    const aprobar = raiz.root.find(
      (n) => n.props.accessibilityLabel === 'Aprobar el pago' && typeof n.props.onPress === 'function',
    );
    await act(async () => aprobar.props.onPress());
    expect(textos(raiz)).toContain('Solo en desarrollo. Toques: 1');
  });

  it('fuera de desarrollo la ruta lleva a la entrada', async () => {
    entorno.__DEV__ = false;
    expect(textos(await montar(<Galeria />))).toEqual(['redirige:/']);
  });
});

describe('enlace «Galería v6» en la bienvenida', () => {
  const enlace = (raiz: ReactTestRenderer) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Galería v6' && typeof n.props.onPress === 'function',
    );

  it('en desarrollo abre la galería; en el APK no existe', async () => {
    entorno.__DEV__ = true;
    const raiz = await montar(<Bienvenida />);
    await act(async () => enlace(raiz)[0].props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/galeria-v6');
    entorno.__DEV__ = false;
    expect(enlace(await montar(<Bienvenida />))).toHaveLength(0);
  });
});
