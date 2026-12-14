// Bienvenida y «Entrar» según la maqueta v5 (RD5-2-d): carrusel de fotos con panel crema, mapa de
// entradas (qué pestaña y qué rol abre cada una), cambio de rol en la pestaña de correo, entradas de
// desarrollo solo con __DEV__ y el marco del registro. La pantalla «Elegir rol» (rol.tsx) sigue en el
// repositorio hasta el barrido RD5-9, pero ya no está en el flujo.
import type { ReactElement } from 'react';
import { act, type ReactTestInstance } from 'react-test-renderer';

import Bienvenida from '../../app/(auth)/index';
import Activar from '../../app/(auth)/activar';
import ActivarConEnlace from '../../app/(auth)/activar/[codigo]';
import LoginArrendador from '../../app/(auth)/login-arrendador';
import LoginInquilino from '../../app/(auth)/login-inquilino';
import RegistroArrendador from '../../app/(auth)/registro-arrendador';
import ElegirRol from '../../app/(auth)/rol';
import { ErrorApi } from '../api/cliente';
import { MENSAJE_SESION_VENCIDA } from '../api/errores';
import { crearToken } from '../pruebas/crearToken';
import {
  botonDe,
  campoDe,
  escribirEn,
  hayBoton,
  pulsar,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';

const mockMovimiento = jest.fn<boolean, []>(() => false);
jest.mock('../componentes/v5/usePreferenciaMovimiento', () => ({
  usePreferenciaMovimiento: () => mockMovimiento(),
}));

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
const mockLoginArrendador = jest.fn();
const mockLoginInquilino = jest.fn();
const mockValidarCodigo = jest.fn();
jest.mock('../api/auth', () => ({
  ...jest.requireActual('../api/auth'),
  obtenerCapacidades: async () => ({ verificacion_correo: false, recuperacion_contrasena: true }),
  iniciarSesionArrendador: (...a: unknown[]) => mockLoginArrendador(...a),
  iniciarSesionInquilino: (...a: unknown[]) => mockLoginInquilino(...a),
  validarCodigoAcceso: (...a: unknown[]) => mockValidarCodigo(...a),
}));

type Raiz = Parameters<typeof textosDe>[0];
const entorno = globalThis as unknown as { __DEV__: boolean };
const enDesarrollo = entorno.__DEV__;
afterEach(() => {
  entorno.__DEV__ = enDesarrollo;
  mockParams = {};
  jest.clearAllMocks();
});

const hayTexto = (raiz: Raiz, texto: string) => textosDe(raiz).includes(texto);
const enlace = (raiz: Raiz, texto: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'link' &&
      n.findAll((h) => h.props.children === texto).length > 0,
  );
const porEtiqueta = (raiz: Raiz, rol: string, etiqueta: string) =>
  raiz.root.find((n) => n.props.accessibilityRole === rol && n.props.accessibilityLabel === etiqueta);
const hayPorEtiqueta = (raiz: Raiz, rol: string, etiqueta: string) =>
  raiz.root.findAll((n) => n.props.accessibilityRole === rol && n.props.accessibilityLabel === etiqueta)
    .length > 0;
const porTestID = (raiz: Raiz, testID: string) => raiz.root.find((n) => n.props.testID === testID);
const pestana = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'tab' &&
      n.findAll((h) => h.props.children === etiqueta).length > 0,
  );
/** Pestaña elegida del selector de «Entrar»: null si la pantalla no lo tiene. */
const pestanaElegida = (raiz: Raiz): 'correo' | 'codigo' | null => {
  const hay = (etiqueta: string) => pestana(raiz, etiqueta).props.accessibilityState?.selected === true;
  if (hay('Con correo')) return 'correo';
  if (hay('Con código de inquilino')) return 'codigo';
  return null;
};
/**
 * El rol de la pestaña de correo se lee del enlace que ofrece el otro: con rol arrendador dice
 * «Entra con tu correo de inquilino» y al revés. Null si no hay pestaña de correo.
 */
const rolDeCorreo = (raiz: Raiz): 'arrendador' | 'inquilino' | null => {
  const textos = textosDe(raiz);
  if (textos.includes('Entra con tu correo de inquilino')) return 'arrendador';
  if (textos.includes('Entra con tu correo de arrendador')) return 'inquilino';
  return null;
};
const sinIniciar = () => new ErrorApi({ status: 401, codigo: 'NO_AUTENTICADO', mensaje: 'x' });

describe('bienvenida', () => {
  it('con __DEV__ ofrece "Diagnóstico", "Galería" y "Galería v5"', async () => {
    entorno.__DEV__ = true;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Diagnóstico')).toBe(true);
    expect(hayTexto(raiz, 'Galería')).toBe(true);
    expect(hayTexto(raiz, 'Galería v5')).toBe(true);
  });

  it('fuera de __DEV__ no hay entradas de desarrollo', async () => {
    entorno.__DEV__ = false;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Diagnóstico')).toBe(false);
    expect(hayTexto(raiz, 'Galería')).toBe(false);
    expect(hayTexto(raiz, 'Galería v5')).toBe(false);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'link')).toHaveLength(0);
  });

  it.each([true, false])('«Elegir rol» ya no está en el flujo (__DEV__=%s)', async (dev) => {
    entorno.__DEV__ = dev;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Elegir rol')).toBe(false);
    expect(hayBoton(raiz, 'Elegir rol')).toBe(false);
    expect(mockPush).not.toHaveBeenCalledWith('/rol');
  });

  it('primera escena: pastilla «RentCheck», ceja, titular, subtítulo, dos tarjetas y «Ya tengo cuenta · Entrar»', async () => {
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    const textos = textosDe(raiz);
    expect(textos).toEqual(
      expect.arrayContaining([
        'RentCheck',
        'Arriendos en Colombia',
        'Tus arriendos, en orden',
        'Contratos, pagos y recibos de todos tus inmuebles en un solo lugar.',
        'Soy arrendador',
        'Tengo inmuebles',
        'Soy inquilino',
        'Tengo un código',
        'Ya tengo cuenta · Entrar',
      ]),
    );
    // La foto y el panel van separados: la foto arriba con las esquinas de abajo redondeadas.
    const foto = porTestID(raiz, 'foto-bienvenida');
    expect(foto.props.style).toMatchObject({ borderBottomLeftRadius: 28, borderBottomRightRadius: 28 });
    // Las tres ventanitas: la de la foto actual, elegida.
    for (const [n, elegida] of [[1, true], [2, false], [3, false]] as const) {
      const ventana = porEtiqueta(raiz, 'tab', `Foto ${n} de 3`);
      expect(ventana.props.accessibilityState.selected).toBe(elegida);
    }
    // El texto largo del diseño anterior ya no está.
    expect(hayTexto(raiz, 'Cada mes, en una ventana: pagado, en revisión o vencido.')).toBe(false);
  });

  it('el aviso de sesión vencida se conserva en el panel', async () => {
    const vencida = {
      token: crearToken({ id: 'a1', exp: 1 }),
      rol: 'arrendador' as const,
      usuario: { id: 'a1', nombre: 'Marta', correo: 'm@x.co' },
    };
    const { raiz } = await renderizarPantalla(<Bienvenida />, vencida);
    expect(hayTexto(raiz, MENSAJE_SESION_VENCIDA)).toBe(true);
  });

  it('las ventanitas llevan a su foto y el texto acompaña a la foto', async () => {
    mockMovimiento.mockReturnValue(true); // sin animaciones ni avance solo
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    try {
      await act(async () => porEtiqueta(raiz, 'tab', 'Foto 2 de 3').props.onPress());
      expect(hayTexto(raiz, 'Para los dos lados')).toBe(true);
      expect(hayTexto(raiz, 'El inquilino reporta, tú apruebas')).toBe(true);
      expect(porEtiqueta(raiz, 'tab', 'Foto 2 de 3').props.accessibilityState.selected).toBe(true);
      await act(async () => porEtiqueta(raiz, 'tab', 'Foto 3 de 3').props.onPress());
      expect(hayTexto(raiz, 'Cada ventana encendida es un arriendo al día')).toBe(true);
      expect(hayTexto(raiz, 'Tus arriendos, en orden')).toBe(false);
    } finally {
      mockMovimiento.mockReturnValue(false);
    }
  });

  it.each([false, true])('avanza si se permite el movimiento y respeta la pausa (reducir=%s)', async (reducir) => {
    mockMovimiento.mockReturnValue(reducir);
    // Solo setTimeout/Date: falsear microtareas y nextTick dejaría colgado el `await` del arnés de pantallas.
    jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'setImmediate', 'nextTick'] });
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    const foto = (alt: string) => raiz.root.findAll((n) =>
      n.props.accessible === true && n.props.accessibilityLabel === alt,
    ).length > 0;
    const primera = 'Calle con edificios de ladrillo';
    const segunda = 'Edificio de apartamentos con balcones';
    const tercera = 'Edificio de noche con ventanas encendidas';
    try {
      expect(foto(primera)).toBe(true);
      // Con «Reducir movimiento» no hay botón de pausa (ni nada que pausar).
      expect(hayPorEtiqueta(raiz, 'button', 'Pausar fotos')).toBe(!reducir);
      await act(async () => jest.advanceTimersByTime(6000));
      expect(foto(reducir ? primera : segunda)).toBe(true);
      if (!reducir) {
        await act(async () => porEtiqueta(raiz, 'button', 'Pausar fotos').props.onPress());
        await act(async () => jest.advanceTimersByTime(6000));
        expect(foto(segunda)).toBe(true);
        await act(async () => porEtiqueta(raiz, 'button', 'Reanudar fotos').props.onPress());
        await act(async () => jest.advanceTimersByTime(6000));
        expect(foto(tercera)).toBe(true);
        expect(porEtiqueta(raiz, 'tab', 'Foto 3 de 3').props.accessibilityState.selected).toBe(true);
      }
    } finally {
      act(() => raiz.unmount());
      jest.useRealTimers();
      mockMovimiento.mockReturnValue(false);
    }
  });
});

describe('mapa de entradas: cada una abre «Entrar» con su pestaña y su rol', () => {
  // La ruta a la que navega cada botón de la bienvenida y la pantalla que la sirve.
  const RUTAS: Record<string, () => ReactElement> = {
    '/login-arrendador': () => <LoginArrendador />,
    '/login-inquilino': () => <LoginInquilino />,
    '/activar': () => <Activar />,
  };
  const entradas: [string, (raiz: Raiz) => ReactTestInstance, string, 'correo' | 'codigo', 'arrendador' | 'inquilino' | null][] = [
    ['«Soy arrendador»', (r) => porTestID(r, 'entrada-arrendador'), '/login-arrendador', 'correo', 'arrendador'],
    ['«Soy inquilino»', (r) => porTestID(r, 'entrada-inquilino'), '/activar', 'codigo', null],
    ['«Ya tengo cuenta · Entrar»', (r) => porTestID(r, 'entrada-ya-tengo-cuenta'), '/login-arrendador', 'correo', 'arrendador'],
  ];

  it.each(entradas)('bienvenida %s → %s', async (_nombre, boton, ruta, pestanaEsperada, rolEsperado) => {
    const bienvenida = await renderizarPantalla(<Bienvenida />);
    await act(async () => boton(bienvenida.raiz).props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith(ruta);
    expect(mockPush).toHaveBeenCalledTimes(1);
    const { raiz } = await renderizarPantalla(RUTAS[ruta]());
    expect(textosDe(raiz)).toContain('Entrar');
    expect(pestanaElegida(raiz)).toBe(pestanaEsperada);
    if (rolEsperado) expect(rolDeCorreo(raiz)).toBe(rolEsperado);
    // Ninguna entrada llama a un servicio por sí sola.
    expect(mockLoginArrendador).not.toHaveBeenCalled();
    expect(mockLoginInquilino).not.toHaveBeenCalled();
    expect(mockValidarCodigo).not.toHaveBeenCalled();
  });

  it.each([
    ['/login-arrendador', 'correo', 'arrendador'],
    ['/login-inquilino', 'correo', 'inquilino'],
    ['/activar', 'codigo', null],
  ] as const)('la ruta %s abre la pestaña %s (rol %s)', async (ruta, pestanaEsperada, rolEsperado) => {
    const { raiz } = await renderizarPantalla(RUTAS[ruta]());
    expect(pestanaElegida(raiz)).toBe(pestanaEsperada);
    if (rolEsperado) expect(rolDeCorreo(raiz)).toBe(rolEsperado);
    else expect(rolDeCorreo(raiz)).toBeNull();
    expect(hayTexto(raiz, 'RentCheck')).toBe(true);
  });

  it('el enlace rentcheck://activar/<codigo> abre la pestaña de código con el código escrito, sin enviarlo', async () => {
    mockParams = { codigo: 'rc-ab3d-9kpx' };
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
    expect(pestanaElegida(raiz)).toBe('codigo');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('RC-AB3D-9KPX');
    expect(mockValidarCodigo).not.toHaveBeenCalled();
    // Espera el toque de «Ver mi contrato».
    mockValidarCodigo.mockResolvedValueOnce({
      requiere_inicio_sesion: false,
      mensaje: 'ok',
      nombreInquilino: 'Camilo Pardo',
      nombreUnidad: 'Apto 302',
      direccionInmueble: 'Calle 45 # 12-30',
    });
    await pulsar(raiz, 'Ver mi contrato');
    expect(mockValidarCodigo).toHaveBeenCalledWith('RC-AB3D-9KPX');
  });

  it('el enlace con un código mal formado abre la pestaña de código vacía y con el aviso', async () => {
    mockParams = { codigo: 'xyz' };
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
    expect(pestanaElegida(raiz)).toBe('codigo');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('');
    expect(hayTexto(raiz, 'El enlace no es válido. Escribe tu código.')).toBe(true);
    expect(mockValidarCodigo).not.toHaveBeenCalled();
  });

  it('desde la pestaña de código, «Con correo» usa el rol inquilino (el de «Soy inquilino»), a la vista', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await act(async () => pestana(raiz, 'Con correo').props.onPress());
    expect(pestanaElegida(raiz)).toBe('correo');
    expect(rolDeCorreo(raiz)).toBe('inquilino');
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('Entrar: el rol de la pestaña de correo se cambia, nunca se adivina', () => {
  async function llenarYEntrar(raiz: Raiz) {
    await escribirEn(raiz, 'Correo', 'camilo@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'Clave2026');
    await pulsar(raiz, 'Entrar');
  }

  it('con rol arrendador, «Entra con tu correo de inquilino» cambia el rol y «Entrar» llama al endpoint del inquilino', async () => {
    mockLoginInquilino.mockRejectedValueOnce(sinIniciar());
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    expect(rolDeCorreo(raiz)).toBe('arrendador');
    expect(hayTexto(raiz, '¿Eres inquilino? ')).toBe(true);
    await escribirEn(raiz, 'Correo', 'camilo@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'Clave2026');
    await act(async () => enlace(raiz, 'Entra con tu correo de inquilino').props.onPress());
    expect(rolDeCorreo(raiz)).toBe('inquilino');
    expect(hayTexto(raiz, '¿Eres arrendador? ')).toBe(true);
    // Lo escrito se conserva al cambiar de rol.
    expect(campoDe(raiz, 'Correo')?.props.value).toBe('camilo@ejemplo.com');
    await pulsar(raiz, 'Entrar');
    expect(mockLoginInquilino).toHaveBeenCalledTimes(1);
    expect(mockLoginInquilino).toHaveBeenCalledWith('camilo@ejemplo.com', 'Clave2026');
    expect(mockLoginArrendador).not.toHaveBeenCalled();
  });

  it('y al revés: desde el inquilino, «Entra con tu correo de arrendador» llama al endpoint del arrendador', async () => {
    mockLoginArrendador.mockRejectedValueOnce(sinIniciar());
    const { raiz } = await renderizarPantalla(<LoginInquilino />);
    expect(rolDeCorreo(raiz)).toBe('inquilino');
    await act(async () => enlace(raiz, 'Entra con tu correo de arrendador').props.onPress());
    expect(rolDeCorreo(raiz)).toBe('arrendador');
    await llenarYEntrar(raiz);
    expect(mockLoginArrendador).toHaveBeenCalledTimes(1);
    expect(mockLoginInquilino).not.toHaveBeenCalled();
  });

  it('un rechazo (401) con un rol no prueba el otro rol por su cuenta', async () => {
    mockLoginArrendador.mockRejectedValueOnce(sinIniciar());
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    await llenarYEntrar(raiz);
    expect(mockLoginArrendador).toHaveBeenCalledTimes(1);
    expect(mockLoginInquilino).not.toHaveBeenCalled();
    expect(raiz.root.findAllByProps({ testID: 'aviso-acceso-error' }).length).toBeGreaterThan(0);
    // Quien lo desee cambia de rol, y el aviso del otro rol deja de verse.
    await act(async () => enlace(raiz, 'Entra con tu correo de inquilino').props.onPress());
    expect(raiz.root.findAllByProps({ testID: 'aviso-acceso-error' })).toHaveLength(0);
    expect(mockLoginInquilino).not.toHaveBeenCalled();
  });

  it('«¿Olvidé mi contraseña?» lleva a recuperar con el rol vigente', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    await act(async () => enlace(raiz, 'Entra con tu correo de inquilino').props.onPress());
    await act(async () => enlace(raiz, 'Olvidé mi contraseña').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/recuperar-contrasena',
      params: { rol: 'inquilino' },
    });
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
      (n) => typeof n.type === 'string' && n.props.testID === 'campo-acceso-v5',
    );
    expect(campos).toHaveLength(4);
    for (const campo of campos) {
      expect(campo.findAll((n) => n.props.children === 'Crear cuenta')).toHaveLength(0);
    }
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Crea tu cuenta', 'Arrendador']));
  });

  it('RD5-2-d: lleva el mismo marco que «Entrar»: franja de foto con «Atrás» y panel crema con el título', async () => {
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    expect(porTestID(raiz, 'franja-acceso')).toBeDefined();
    await act(async () => porEtiqueta(raiz, 'button', 'Atrás').props.onPress());
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'header').length).toBeGreaterThan(0);
  });

  it('G-1: no ofrece tipo de documento (solo cédula)', async () => {
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    expect(textosDe(raiz).join(' ')).not.toMatch(/documento|NIT|pasaporte/i);
  });
});

describe('Entrar (maqueta v5, capturas 03 y 04)', () => {
  it('estructura: franja con «Atrás», ceja «RentCheck», título «Entrar» y el selector de dos pestañas', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    expect(porTestID(raiz, 'franja-acceso')).toBeDefined();
    await act(async () => porEtiqueta(raiz, 'button', 'Atrás').props.onPress());
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz).slice(0, 2)).toEqual(['RentCheck', 'Entrar']);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'header' &&
      n.findAll((h) => h.props.children === 'Entrar').length > 0).length).toBeGreaterThan(0);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Con correo', 'Con código de inquilino']));
    expect(pestanaElegida(raiz)).toBe('correo');
  });

  it('pestaña «Con correo» (arrendador): campos, «Entrar», «Olvidé mi contraseña» debajo y la fila «¿Primera vez?»', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    expect(campoDe(raiz, 'Correo')).toBeDefined();
    expect(campoDe(raiz, 'Contraseña')).toBeDefined();
    expect(campoDe(raiz, 'Código que te dio tu arrendador')).toBeUndefined();
    expect(hayBoton(raiz, 'Entrar')).toBe(true);
    expect(hayPorEtiqueta(raiz, 'button', 'Mostrar contraseña')).toBe(true);
    // Orden de la captura 03: Correo, Contraseña, Entrar, Olvidé mi contraseña, ¿Primera vez?
    const textos = textosDe(raiz);
    const orden = ['Correo', 'Contraseña', 'Mostrar', 'Entrar', 'Olvidé mi contraseña', '¿Primera vez?'];
    const posiciones = orden.map((t) => textos.lastIndexOf(t));
    expect(posiciones.every((p) => p >= 0)).toBe(true);
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones);
    expect(textos).toContain('Crea tu cuenta de arrendador gratis');
    act(() => porEtiqueta(raiz, 'link', '¿Primera vez? Crea tu cuenta de arrendador gratis').props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/registro-arrendador');
  });

  it('pestaña «Con código de inquilino»: el campo y «Pegar código» primero, ayuda, botón ámbar y nota de 7 días', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    await act(async () => pestana(raiz, 'Con código de inquilino').props.onPress());
    expect(pestanaElegida(raiz)).toBe('codigo');
    expect(campoDe(raiz, 'Correo')).toBeUndefined();
    expect(hayBoton(raiz, 'Pegar código')).toBe(true);
    expect(hayBoton(raiz, 'Ver mi contrato')).toBe(true);
    expect(hayBoton(raiz, 'Abrir mi contrato')).toBe(false);
    expect(textosDe(raiz).join(' ')).toContain('sirve por 7 días');
    // «Ver mi contrato» es el botón ámbar.
    const boton = botonDe(raiz, 'Ver mi contrato');
    expect(JSON.stringify(boton.props.style({ pressed: false }))).toContain('#F6C453');
  });

  it('inquilino: la pestaña de correo trae la fila de registro y el enlace «¿Eres arrendador?»', async () => {
    const { raiz } = await renderizarPantalla(<LoginInquilino />);
    expect(pestanaElegida(raiz)).toBe('correo');
    expect(textosDe(raiz).join(' ')).toContain('¿Eres arrendador?');
    expect(textosDe(raiz).join(' ')).toContain('¿Primera vez?');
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
