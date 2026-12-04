// R1-B / RD1: bienvenida sin enlaces de desarrollo fuera de __DEV__, elección de rol (Paso 1 de 2) y
// comprobaciones propias de las pantallas de acceso rediseñadas (sistema v2, fondo tinta).
import { act } from 'react-test-renderer';

import Bienvenida from '../../app/(auth)/index';
import LoginArrendador from '../../app/(auth)/login-arrendador';
import LoginInquilino from '../../app/(auth)/login-inquilino';
import RegistroArrendador from '../../app/(auth)/registro-arrendador';
import ElegirRol from '../../app/(auth)/rol';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => ({}),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('../api/auth', () => ({
  ...jest.requireActual('../api/auth'),
  obtenerCapacidades: async () => ({ verificacion_correo: false, recuperacion_contrasena: true }),
}));

type Raiz = Parameters<typeof textosDe>[0];
const entorno = globalThis as unknown as { __DEV__: boolean };
const enDesarrollo = entorno.__DEV__;
afterEach(() => {
  entorno.__DEV__ = enDesarrollo;
  jest.clearAllMocks();
});

const hayTexto = (raiz: Raiz, texto: string) => textosDe(raiz).includes(texto);
const enlace = (raiz: Raiz, texto: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'link' &&
      n.findAll((h) => h.props.children === texto).length > 0,
  );

describe('bienvenida', () => {
  it('con __DEV__ ofrece "Diagnóstico" y "Galería"', async () => {
    entorno.__DEV__ = true;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Diagnóstico')).toBe(true);
    expect(hayTexto(raiz, 'Galería')).toBe(true);
  });

  it('fuera de __DEV__ no hay enlaces de desarrollo', async () => {
    entorno.__DEV__ = false;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Diagnóstico')).toBe(false);
    expect(hayTexto(raiz, 'Galería')).toBe(false);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'link')).toHaveLength(0);
  });

  it('muestra la marca, la fachada y las dos entradas: "Empezar" (elige rol) y "Entrar"', async () => {
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'RentCheck')).toBe(true);
    expect(hayTexto(raiz, 'Arriendos en Colombia')).toBe(true);
    expect(hayTexto(raiz, 'Cada ventana encendida es un arriendo al día.')).toBe(true);
    expect(raiz.root.findAllByProps({ testID: 'fachada-bienvenida' }).length).toBeGreaterThan(0);
    await act(async () => botonDe(raiz, 'Empezar').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith('/rol');
    await act(async () => botonDe(raiz, 'Entrar').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith('/login-arrendador');
  });
});

describe('elección de rol (Paso 1 de 2)', () => {
  const fila = (raiz: Raiz, rol: string) =>
    raiz.root.find((n) => n.props.accessibilityRole === 'radio' && n.props.testID === `rol-${rol}`);

  it('empieza con arrendador elegido y la ventana encendida marca la elección', async () => {
    const { raiz } = await renderizarPantalla(<ElegirRol />);
    expect(hayTexto(raiz, '¿De qué lado de la puerta estás?')).toBe(true);
    expect(hayTexto(raiz, 'Paso 1 de 2')).toBe(true);
    expect(fila(raiz, 'arrendador').props.accessibilityState.checked).toBe(true);
    expect(fila(raiz, 'inquilino').props.accessibilityState.checked).toBe(false);
    expect(fila(raiz, 'arrendador').findAllByProps({ testID: 'ventana-pagado' }).length).toBeGreaterThan(0);
    expect(fila(raiz, 'inquilino').findAllByProps({ testID: 'ventana-libre' }).length).toBeGreaterThan(0);
  });

  it('"Continuar" lleva al ingreso del rol elegido: arrendador → login, inquilino → activar', async () => {
    const { raiz } = await renderizarPantalla(<ElegirRol />);
    await act(async () => botonDe(raiz, 'Continuar').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith('/login-arrendador');
    act(() => fila(raiz, 'inquilino').props.onPress());
    expect(fila(raiz, 'inquilino').props.accessibilityState.checked).toBe(true);
    expect(fila(raiz, 'arrendador').props.accessibilityState.checked).toBe(false);
    await act(async () => botonDe(raiz, 'Continuar').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith('/activar');
    // Elegir no navega: solo "Continuar".
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('"← Atrás" vuelve a la pantalla anterior', async () => {
    const { raiz } = await renderizarPantalla(<ElegirRol />);
    const atras = raiz.root.find(
      (n) => n.props.accessibilityRole === 'button' && n.props.accessibilityLabel === 'Atrás',
    );
    await act(async () => atras.props.onPress());
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('registro del arrendador', () => {
  it('"Crear cuenta" es la acción principal, anclada al pie de la pantalla de acceso, no entre los campos', async () => {
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    const pie = raiz.root.findByProps({ testID: 'pie-acceso' });
    expect(pie.findAll((n) => n.props.children === 'Crear cuenta').length).toBeGreaterThan(0);
    const campos = raiz.root.findAll(
      (n) => typeof n.type === 'string' && n.props.testID === 'campo-subrayado',
    );
    expect(campos).toHaveLength(4);
    for (const campo of campos) {
      expect(campo.findAll((n) => n.props.children === 'Crear cuenta')).toHaveLength(0);
    }
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Crea tu cuenta', 'Arrendador']));
  });
});

describe('login rediseñado', () => {
  it('arrendador: "Hola de nuevo.", "Olvidé mi contraseña", botón principal y "¿Primera vez? Crea tu cuenta"', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    expect(hayTexto(raiz, 'Hola de nuevo.')).toBe(true);
    expect(hayTexto(raiz, 'Olvidé mi contraseña')).toBe(true);
    expect(hayBoton(raiz, 'Entrar')).toBe(true);
    expect(textosDe(raiz).join(' ')).toContain('¿Primera vez?');
    act(() => enlace(raiz, 'Crea tu cuenta').props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/registro-arrendador');
    act(() => enlace(raiz, 'Entra como inquilino').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith('/login-inquilino');
  });

  it('inquilino: "¿Aún no tienes cuenta? Tengo un código de activación" lleva a /activar', async () => {
    const { raiz } = await renderizarPantalla(<LoginInquilino />);
    expect(textosDe(raiz).join(' ')).toContain('¿Aún no tienes cuenta?');
    act(() => enlace(raiz, 'Tengo un código de activación').props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/activar');
  });

  it('G1 queda reservado: no hay botón de Google ni separador visible todavía', async () => {
    for (const pantalla of [<LoginArrendador key="a" />, <LoginInquilino key="i" />]) {
      const { raiz } = await renderizarPantalla(pantalla);
      const todo = textosDe(raiz).join(' ');
      expect(todo).not.toMatch(/Google/i);
      expect(todo).not.toContain('o con tu correo');
    }
  });
});
