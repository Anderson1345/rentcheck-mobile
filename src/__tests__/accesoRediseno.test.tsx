// Bienvenida, «Entrar» y registro (v6, pantallas 1 a 3): mapa de entradas (a qué pantalla y con qué rol lleva cada una),
// cambio de rol, entradas de desarrollo solo con __DEV__ y dónde va cada botón. No hay pantalla «Elegir rol».
import type { ReactElement } from 'react';
import { act } from 'react-test-renderer';

import Bienvenida from '../../app/(auth)/index';
import Activar from '../../app/(auth)/activar';
import ActivarConEnlace from '../../app/(auth)/activar/[codigo]';
import LoginArrendador from '../../app/(auth)/login-arrendador';
import LoginInquilino from '../../app/(auth)/login-inquilino';
import RegistroArrendador from '../../app/(auth)/registro-arrendador';
import { ErrorApi } from '../api/cliente';
import { MENSAJE_SESION_VENCIDA } from '../api/errores';
import { crearToken } from '../pruebas/crearToken';
import {
  campoDe,
  escribirEn,
  hayBoton,
  pulsar,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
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
const porTestID = (raiz: Raiz, testID: string) => raiz.root.find((n) => n.props.testID === testID);
const opcionDeRol = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'radio' &&
      n.findAll((h) => h.props.children === etiqueta).length > 0,
  );
/** El rol elegido en «Entrar», a la vista; null si la pantalla no lo pregunta. */
const rolElegido = (raiz: Raiz): 'arrendador' | 'inquilino' | null => {
  if (raiz.root.findAll((n) => n.props.accessibilityRole === 'radio').length === 0) return null;
  const elegido = (etiqueta: string) => {
    const { checked, selected } = opcionDeRol(raiz, etiqueta).props.accessibilityState;
    return checked === true || selected === true;
  };
  expect(elegido('Arrendador')).toBe(!elegido('Inquilino'));
  return elegido('Arrendador') ? 'arrendador' : 'inquilino';
};
const sinIniciar = () => new ErrorApi({ status: 401, codigo: 'NO_AUTENTICADO', mensaje: 'x' });

describe('bienvenida', () => {
  it('con __DEV__ ofrece "Diagnóstico" y "Galería v6"', async () => {
    entorno.__DEV__ = true;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Diagnóstico')).toBe(true);
    expect(hayTexto(raiz, 'Galería')).toBe(false);
    expect(hayTexto(raiz, 'Galería v6')).toBe(true);
  });

  it('fuera de __DEV__ no hay entradas de desarrollo', async () => {
    entorno.__DEV__ = false;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Diagnóstico')).toBe(false);
    expect(hayTexto(raiz, 'Galería')).toBe(false);
    expect(hayTexto(raiz, 'Galería v6')).toBe(false);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'link')).toHaveLength(0);
  });

  it.each([true, false])('«Elegir rol» ya no está en el flujo (__DEV__=%s)', async (dev) => {
    entorno.__DEV__ = dev;
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(hayTexto(raiz, 'Elegir rol')).toBe(false);
    expect(hayBoton(raiz, 'Elegir rol')).toBe(false);
    expect(mockPush).not.toHaveBeenCalledWith('/rol');
  });

  it('dibujos en vez de fotos, el título y las tres entradas, con un solo botón principal', async () => {
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'RentCheck',
        'Las cuentas del arriendo, claras para los dos',
        'Contratos, pagos y recibos en el celular.',
        'Tengo inmuebles',
        'Quiero llevar mis arriendos',
        'Vivo en arriendo',
        'Quiero ver mis pagos y recibos',
        'Ya tengo cuenta',
      ]),
    );
    // La escena es decorativa: el lector de pantalla la salta y no se puede tocar.
    const escena = porTestID(raiz, 'escena-bienvenida');
    expect(escena.props).toMatchObject({
      pointerEvents: 'none',
      importantForAccessibility: 'no-hide-descendants',
    });
    // Sin carrusel: nada avanza solo ni hay fotos que pasar.
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'tab')).toHaveLength(0);
    expect(hayBoton(raiz, 'Pausar fotos')).toBe(false);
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
});

describe('mapa de entradas: cada una lleva a su pantalla y con su rol', () => {
  // La ruta a la que navega cada botón de la bienvenida y la pantalla que la sirve.
  const RUTAS: Record<string, () => ReactElement> = {
    '/registro-arrendador': () => <RegistroArrendador />,
    '/login-arrendador': () => <LoginArrendador />,
    '/login-inquilino': () => <LoginInquilino />,
    '/activar': () => <Activar />,
  };

  it.each([
    ['entrada-arrendador', '/registro-arrendador', 'Crea tu cuenta', null],
    ['entrada-inquilino', '/activar', 'Escribe tu código', null],
    ['entrada-ya-tengo-cuenta', '/login-arrendador', 'Qué bueno verte', 'arrendador'],
  ] as const)('bienvenida %s → %s', async (testID, ruta, titulo, rolEsperado) => {
    const bienvenida = await renderizarPantalla(<Bienvenida />);
    await act(async () => porTestID(bienvenida.raiz, testID).props.onPress());
    // Quien vive en arriendo dice primero si tiene un código.
    if (testID === 'entrada-inquilino') {
      expect(mockPush).not.toHaveBeenCalled();
      await act(async () => porTestID(bienvenida.raiz, 'tengo-codigo').props.onPress());
    }
    expect(mockPush).toHaveBeenLastCalledWith(ruta);
    expect(mockPush).toHaveBeenCalledTimes(1);
    const { raiz } = await renderizarPantalla(RUTAS[ruta]());
    expect(textosDe(raiz)).toContain(titulo);
    expect(rolElegido(raiz)).toBe(rolEsperado);
    // Ninguna entrada llama a un servicio por sí sola.
    expect(mockLoginArrendador).not.toHaveBeenCalled();
    expect(mockLoginInquilino).not.toHaveBeenCalled();
    expect(mockValidarCodigo).not.toHaveBeenCalled();
  });

  it.each([
    ['/login-arrendador', 'arrendador'],
    ['/login-inquilino', 'inquilino'],
  ] as const)('la ruta %s abre «Entrar» con el rol %s', async (ruta, rolEsperado) => {
    const { raiz } = await renderizarPantalla(RUTAS[ruta]());
    expect(rolElegido(raiz)).toBe(rolEsperado);
    expect(campoDe(raiz, 'Correo')).toBeDefined();
    expect(campoDe(raiz, 'Código que te dio tu arrendador')).toBeUndefined();
  });

  it('/activar abre el código, sin correo ni contraseña', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    expect(campoDe(raiz, 'Código que te dio tu arrendador')).toBeDefined();
    expect(campoDe(raiz, 'Correo')).toBeUndefined();
  });

  it('el enlace rentcheck://activar/<codigo> abre el código ya escrito, sin enviarlo', async () => {
    mockParams = { codigo: 'rc-ab3d-9kpx' };
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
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

  it('el enlace con un código mal formado abre el campo vacío y con el aviso', async () => {
    mockParams = { codigo: 'xyz' };
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('');
    expect(hayTexto(raiz, 'El enlace no es válido. Escribe tu código.')).toBe(true);
    expect(mockValidarCodigo).not.toHaveBeenCalled();
  });

  it('desde el código, «Ya tengo cuenta» lleva a «Entrar» como inquilino', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await pulsar(raiz, 'Ya tengo cuenta');
    expect(mockPush).toHaveBeenLastCalledWith('/login-inquilino');
  });
});

describe('Entrar: el rol se elige a la vista, nunca se adivina', () => {
  async function llenarYEntrar(raiz: Raiz) {
    await escribirEn(raiz, 'Correo', 'camilo@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'Clave2026');
    await pulsar(raiz, 'Entrar');
  }
  const elegir = (raiz: Raiz, etiqueta: string) =>
    act(async () => opcionDeRol(raiz, etiqueta).props.onPress());

  it('elegir «Inquilino» conserva lo escrito y «Entrar» llama solo al endpoint del inquilino', async () => {
    mockLoginInquilino.mockRejectedValueOnce(sinIniciar());
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    expect(rolElegido(raiz)).toBe('arrendador');
    await escribirEn(raiz, 'Correo', 'camilo@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'Clave2026');
    await elegir(raiz, 'Inquilino');
    expect(rolElegido(raiz)).toBe('inquilino');
    expect(campoDe(raiz, 'Correo')?.props.value).toBe('camilo@ejemplo.com');
    await pulsar(raiz, 'Entrar');
    expect(mockLoginInquilino).toHaveBeenCalledTimes(1);
    expect(mockLoginInquilino).toHaveBeenCalledWith('camilo@ejemplo.com', 'Clave2026');
    expect(mockLoginArrendador).not.toHaveBeenCalled();
  });

  it('y al revés: desde el inquilino, elegir «Arrendador» llama al endpoint del arrendador', async () => {
    mockLoginArrendador.mockRejectedValueOnce(sinIniciar());
    const { raiz } = await renderizarPantalla(<LoginInquilino />);
    expect(rolElegido(raiz)).toBe('inquilino');
    await elegir(raiz, 'Arrendador');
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
    await elegir(raiz, 'Inquilino');
    expect(raiz.root.findAllByProps({ testID: 'aviso-acceso-error' })).toHaveLength(0);
    expect(mockLoginInquilino).not.toHaveBeenCalled();
  });

  it('«Olvidé mi contraseña» lleva a recuperar con el rol vigente', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    await elegir(raiz, 'Inquilino');
    await pulsar(raiz, 'Olvidé mi contraseña');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/recuperar-contrasena',
      params: { rol: 'inquilino' },
    });
  });
});

describe('registro del arrendador', () => {
  it('«Crear mi cuenta» es la acción principal, fija en el pie, no entre los campos', async () => {
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    const pie = porTestID(raiz, 'accion-fija');
    expect(pie.findAll((n) => n.props.children === 'Crear mi cuenta').length).toBeGreaterThan(0);
    const campos = raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'campo-caja');
    expect(campos).toHaveLength(4);
    for (const campo of campos) {
      expect(campo.findAll((n) => n.props.children === 'Crear mi cuenta')).toHaveLength(0);
    }
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Crea tu cuenta', 'Toma un minuto']));
  });

  it('«Volver» y, para quien ya tiene cuenta, el camino a «Entrar»', async () => {
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalledTimes(1);
    await pulsar(raiz, 'Ya tengo cuenta');
    expect(mockPush).toHaveBeenLastCalledWith('/login-arrendador');
  });

  it('G-1: no ofrece tipo de documento (solo cédula)', async () => {
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    expect(textosDe(raiz).join(' ')).not.toMatch(/documento|NIT|pasaporte/i);
  });
});

describe('Entrar (v6, pantalla 2)', () => {
  it('cabecera ámbar con «Volver», el rol, los campos, «Entrar» y debajo los dos enlaces', async () => {
    const { raiz } = await renderizarPantalla(<LoginArrendador />);
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalledTimes(1);
    const textos = textosDe(raiz);
    const orden = [
      'Qué bueno verte',
      'Entra a tu cuenta',
      'Arrendador',
      'Inquilino',
      'Correo',
      'Contraseña',
      'Mostrar',
      'Entrar',
      'Olvidé mi contraseña',
      'Entrar con código de inquilino',
    ];
    const posiciones = orden.map((t) => textos.indexOf(t));
    expect(posiciones.every((p) => p >= 0)).toBe(true);
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones);
    await pulsar(raiz, 'Entrar con código de inquilino');
    expect(mockPush).toHaveBeenLastCalledWith('/activar');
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
