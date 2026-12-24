// Activación del inquilino con código: pasos 1 y 2, enlace rentcheck://activar/<codigo> y las
// ramas "ya tiene cuenta", verificación pendiente y errores. Todo con respuestas simuladas.
import { act } from 'react-test-renderer';

import Activar from '../../app/(auth)/activar';
import ActivarConEnlace from '../../app/(auth)/activar/[codigo]';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { consumirCodigoPendiente, limpiarCodigoPendiente } from '../sesion/codigoPendiente';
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

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
// Conserva las props de los controles sin montar el desplazamiento ni los gestos nativos.
jest.mock('react-native', () => {
  const real = jest.requireActual<typeof import('react-native')>('react-native');
  return Object.defineProperties(Object.create(real), {
    Pressable: { value: 'Pressable' },
    ScrollView: { value: 'ScrollView' },
  });
});
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('expo-clipboard', () => ({
  getStringAsync: async () => 'rc ab3d 9kpx',
}));
const mockValidar = jest.fn();
const mockCompletar = jest.fn();
jest.mock('../api/auth', () => ({
  ...jest.requireActual('../api/auth'),
  validarCodigoAcceso: (...a: unknown[]) => mockValidar(...a),
  completarRegistroInquilino: (...a: unknown[]) => mockCompletar(...a),
}));

const SIN_CUENTA = {
  requiere_inicio_sesion: false,
  mensaje: 'Puede continuar completando su registro.',
  nombreInquilino: 'Camilo Pardo',
  nombreUnidad: 'Apto 302',
  direccionInmueble: 'Calle 45 # 12-30',
};
const CON_CUENTA = {
  requiere_inicio_sesion: true,
  mensaje: 'Inicia sesión y agrega este código desde la app.',
};
const SESION_INQUILINO = () => ({
  access_token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  inquilino: {
    id: 'i1',
    nombre: 'Camilo Pardo',
    correo: 'camilo@ejemplo.com',
    telefono: '3',
    creado_en: 'x',
  },
});
const error = (status: number, codigo: string) =>
  new ErrorApi({ status, codigo, mensaje: 'técnico' });

type RaizActivacion = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];
/** El botón vive en el pie fijo de la pantalla, no entre los campos (R1-B, R4-D). */
const enBarraFija = (raiz: RaizActivacion, titulo: string) => {
  const pies = raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'accion-fija');
  if (pies.length === 0) return false;
  const tiene = (n: (typeof pies)[number]) =>
    n.findAll((h) => h.props.children === titulo).length > 0;
  const camposEnPantalla = raiz.root.findAll(
    (n) => typeof n.type === 'string' && n.props.testID === 'campo-caja',
  );
  return tiene(pies[0]) && camposEnPantalla.every((campo) => !tiene(campo));
};

async function irAlPaso2(raiz: Awaited<ReturnType<typeof renderizarPantalla>>['raiz']) {
  mockValidar.mockResolvedValueOnce(SIN_CUENTA);
  await escribirEn(raiz, 'Código que te dio tu arrendador', 'rc ab3d 9kpx');
  await pulsar(raiz, 'Ver mi contrato');
}

async function llenarPaso2(
  raiz: Awaited<ReturnType<typeof renderizarPantalla>>['raiz'],
  confirmacion = 'Clave2026',
) {
  await escribirEn(raiz, 'Correo', ' Camilo@Ejemplo.com ');
  await escribirEn(raiz, 'Contraseña', 'Clave2026');
  await escribirEn(raiz, 'Repite la contraseña', confirmacion);
}

let consola: jest.SpyInstance[];
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  limpiarCodigoPendiente();
  consola = (['log', 'warn', 'error', 'info', 'debug'] as const).map((m) =>
    jest.spyOn(console, m).mockImplementation(() => undefined),
  );
});
afterEach(() => {
  // Ningún console.* con el código, la contraseña o el token.
  for (const espia of consola) expect(espia).not.toHaveBeenCalled();
  consola.forEach((e) => e.mockRestore());
});

describe('activar: paso 1 (el código)', () => {
  it('Pegar el código llena el campo y espera el envío explícito', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await pulsar(raiz, 'Pegar el código');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('RC-AB3D-9KPX');
    expect(mockValidar).not.toHaveBeenCalled();
  });

  it('campo con el autofill y el teclado correctos y botón "Ver mi contrato"', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props).toMatchObject({
      autoCapitalize: 'characters',
      autoCorrect: false,
    });
    expect(hayBoton(raiz, 'Ver mi contrato')).toBe(true);
  });

  it('v6: el campo y «Pegar el código» van en el contenido, luego el plazo; «Ver mi contrato», fijo abajo', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    expect(textosDe(raiz)).toContain('Escribe tu código');
    const orden = ['Código', 'Pegar el código', 'Sirve por 7 días', 'Ver mi contrato'];
    const posiciones = orden.map((texto) => textosDe(raiz).indexOf(texto));
    expect(posiciones.every((p) => p >= 0)).toBe(true);
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones);
    expect(enBarraFija(raiz, 'Ver mi contrato')).toBe(true);
  });

  it('quien ya tiene cuenta entra desde aquí, con el rol inquilino a la vista', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await pulsar(raiz, 'Ya tengo cuenta');
    expect(mockPush).toHaveBeenCalledWith('/login-inquilino');
    expect(consumirCodigoPendiente()).toBeNull();
  });

  it('muestra la ayuda del campo según lo escrito: vacío, conteo y «Listo»', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    expect(textosDe(raiz)).toContain('Son 8 letras o números. Puedes escribirlo con o sin «RC-».');
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'rc ab3d');
    expect(textosDe(raiz)).toContain('4 de 8');
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'rc ab3d 9kpx');
    expect(textosDe(raiz)).toContain('Listo. Lo revisamos al tocar «Ver mi contrato».');
  });

  it('mientras se escribe, muestra el valor como RC-XXXX-XXXX', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'rcab3d9kpx');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('RC-AB3D-9KPX');
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'rc ab3d');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('RC-AB3D');
  });

  it.each(['', '   ', 'hola', 'RC-AB3D', 'RC-AB3D-9KP0', 'RC-AB3D-9KPXZ', '12345678'])(
    'un código mal formado (%j) NO se envía al servidor',
    async (malo) => {
      const { raiz } = await renderizarPantalla(<Activar />);
      await escribirEn(raiz, 'Código que te dio tu arrendador', malo);
      await pulsar(raiz, 'Ver mi contrato');
      expect(mockValidar).not.toHaveBeenCalled();
      expect(textosDe(raiz).join(' ')).toContain(
        'Revisa el código: tiene el formato RC-XXXX-XXXX.',
      );
    },
  );

  it('un código bien escrito (aunque venga en minúsculas y con espacios) se envía en formato canónico', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    expect(mockValidar).toHaveBeenCalledTimes(1);
    expect(mockValidar).toHaveBeenCalledWith('RC-AB3D-9KPX');
  });

  it('un código inexistente (404) muestra "Código de acceso no válido." y se queda en el paso 1', async () => {
    mockValidar.mockRejectedValueOnce(error(404, 'NO_ENCONTRADO'));
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Ver mi contrato');
    expect(textosDe(raiz)).toContain('Código de acceso no válido.');
    expect(hayBoton(raiz, 'Probar otro código')).toBe(true);
    expect(campoDe(raiz, 'Contraseña')).toBeUndefined();
  });

  it('429: "Demasiados intentos con códigos inválidos. Espera 15 minutos e inténtalo de nuevo."', async () => {
    mockValidar.mockRejectedValueOnce(error(429, 'DEMASIADOS_INTENTOS'));
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Ver mi contrato');
    expect(textosDe(raiz)).toContain(
      'Demasiados intentos con códigos inválidos. Espera 15 minutos e inténtalo de nuevo.',
    );
  });

  it('sin conexión muestra su mensaje y no reintenta solo', async () => {
    mockValidar.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Ver mi contrato');
    expect(textosDe(raiz).join(' ')).toMatch(/conexión a internet/);
    expect(mockValidar).toHaveBeenCalledTimes(1);
  });

  it('mientras envía, el botón queda bloqueado y un segundo toque no vuelve a enviar', async () => {
    let terminar!: (v: unknown) => void;
    mockValidar.mockReturnValueOnce(new Promise((r) => (terminar = r)));
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Ver mi contrato');
    const bloqueado = botonDe(raiz, 'Entrando…');
    expect(bloqueado.props.disabled).toBe(true);
    expect(bloqueado.props.accessibilityState).toMatchObject({ busy: true });
    expect(mockValidar).toHaveBeenCalledTimes(1);
    await act(async () => terminar(SIN_CUENTA));
  });
});

describe('activar: paso 2 (crear la cuenta)', () => {
  it('saluda con el nombre, la unidad y la dirección del contrato', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    const visibles = textosDe(raiz).join(' | ');
    expect(visibles).toContain('Hola, Camilo');
    expect(visibles).toContain('Apto 302');
    expect(visibles).toContain('Calle 45 # 12-30');
  });

  it('lo que el inquilino ve del contrato es solo lo que dio el servidor: la unidad y la dirección', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    expect(textosDe(raiz)).toContain('Te compartieron el contrato de Apto 302, Calle 45 # 12-30');
    expect(textosDe(raiz).join(' ')).not.toMatch(/\$|al mes/);
  });

  it('sin nombre ni unidad en la respuesta, saluda sin inventar datos', async () => {
    mockValidar.mockResolvedValueOnce({ requiere_inicio_sesion: false, mensaje: 'ok' });
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Ver mi contrato');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Hola', 'Te compartieron un contrato']));
    expect(textosDe(raiz).join(' ')).not.toContain('undefined');
  });

  it('«Volver» regresa al código, que sigue escrito', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await pulsar(raiz, 'Volver');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('RC-AB3D-9KPX');
    expect(campoDe(raiz, 'Contraseña')).toBeUndefined();
  });

  it('«Ya tengo una cuenta» deja el código esperando en memoria y lleva a entrar como inquilino', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await pulsar(raiz, 'Ya tengo una cuenta');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/login-inquilino',
      params: { codigo: 'RC-AB3D-9KPX' },
    });
    expect(mockCompletar).not.toHaveBeenCalled();
    expect(consumirCodigoPendiente()).toBe('RC-AB3D-9KPX');
  });

  it('R1-B: "Crear mi cuenta" queda en el pie anclado de la pantalla de acceso, fuera de los campos', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    expect(enBarraFija(raiz, 'Crear mi cuenta')).toBe(true);
  });

  it('campos con autofill: correo, contraseña nueva y confirmación nueva', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    expect(campoDe(raiz, 'Correo')?.props).toMatchObject({
      keyboardType: 'email-address',
      autoComplete: 'email',
      textContentType: 'emailAddress',
    });
    for (const etiqueta of ['Contraseña', 'Repite la contraseña']) {
      expect(campoDe(raiz, etiqueta)?.props).toMatchObject({
        secureTextEntry: true,
        autoComplete: 'new-password',
        textContentType: 'newPassword',
      });
    }
  });

  it('valida antes de enviar: contraseña corta y confirmación distinta', async () => {
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await escribirEn(raiz, 'Correo', 'camilo@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'corta');
    await escribirEn(raiz, 'Repite la contraseña', 'otra');
    await pulsar(raiz, 'Crear mi cuenta');
    expect(mockCompletar).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'La contraseña debe tener al menos 8 caracteres, con una letra y un número.',
        'Las contraseñas no coinciden.',
      ]),
    );
  });

  it('200 → inicia sesión como inquilino (queda vinculado) con el código en formato canónico', async () => {
    mockCompletar.mockResolvedValueOnce(SESION_INQUILINO());
    const { raiz, controlador } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    expect(mockCompletar).toHaveBeenCalledWith({
      codigo: 'RC-AB3D-9KPX',
      correo: 'camilo@ejemplo.com',
      contrasena: 'Clave2026',
    });
    expect(controlador.obtener().estado).toBe('inquilino');
  });

  it('201 requiere_verificacion → pantalla de verificación con rol inquilino y sin sesión', async () => {
    mockCompletar.mockResolvedValueOnce({
      requiere_verificacion: true,
      correo: 'camilo@ejemplo.com',
    });
    const { raiz, controlador } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    expect(controlador.obtener().estado).toBe('anonimo');
    expect(controlador.obtenerToken()).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/verifica-correo',
      params: { correo: 'camilo@ejemplo.com', rol: 'inquilino' },
    });
  });

  it('409 REQUIERE_INICIO_SESION → paso "ya tengo cuenta" con el mensaje y el botón "Iniciar sesión"', async () => {
    mockCompletar.mockRejectedValueOnce(error(409, 'REQUIERE_INICIO_SESION'));
    const { raiz, controlador } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    expect(controlador.obtener().estado).toBe('anonimo');
    expect(textosDe(raiz).join(' ')).toMatch(/Ya tienes una cuenta/);
    await pulsar(raiz, 'Iniciar sesión');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/login-inquilino',
      params: { codigo: 'RC-AB3D-9KPX' },
    });
    expect(consumirCodigoPendiente()).toBe('RC-AB3D-9KPX');
  });

  it('409 genérico no revela si el correo existe', async () => {
    mockCompletar.mockRejectedValueOnce(error(409, 'CONFLICTO'));
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    const visibles = textosDe(raiz).join(' ');
    expect(visibles).toContain('No pudimos completar el registro con esos datos');
    expect(visibles).not.toMatch(/ya existe|ya está registrado/i);
  });

  it('404 (código vencido o usado entre pasos) vuelve al paso 1 con el mensaje', async () => {
    mockCompletar.mockRejectedValueOnce(error(404, 'NO_ENCONTRADO'));
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    expect(textosDe(raiz)).toContain('Código de acceso no válido.');
    expect(campoDe(raiz, 'Código que te dio tu arrendador')).toBeDefined();
  });

  it('429 muestra el mensaje de espera de 15 minutos', async () => {
    mockCompletar.mockRejectedValueOnce(error(429, 'DEMASIADOS_INTENTOS'));
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    expect(textosDe(raiz).join(' ')).toContain('Espera 15 minutos');
  });

  it('mientras envía, el botón se bloquea y no hay segundo envío', async () => {
    let terminar!: (v: unknown) => void;
    mockCompletar.mockReturnValueOnce(new Promise((r) => (terminar = r)));
    const { raiz } = await renderizarPantalla(<Activar />);
    await irAlPaso2(raiz);
    await llenarPaso2(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    expect(botonDe(raiz, 'Creando cuenta…').props.disabled).toBe(true);
    expect(mockCompletar).toHaveBeenCalledTimes(1);
    await act(async () => terminar(SESION_INQUILINO()));
  });
});

describe('activar: la persona ya tiene cuenta (lo dice validar-codigo)', () => {
  it('muestra el mensaje del servidor y "Iniciar sesión" lleva al login con el código pendiente', async () => {
    mockValidar.mockResolvedValueOnce(CON_CUENTA);
    const { raiz } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await pulsar(raiz, 'Ver mi contrato');
    expect(textosDe(raiz)).toContain('Inicia sesión y agrega este código desde la app.');
    expect(campoDe(raiz, 'Contraseña')).toBeUndefined();
    expect(enBarraFija(raiz, 'Iniciar sesión')).toBe(true);
    await pulsar(raiz, 'Iniciar sesión');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/login-inquilino',
      params: { codigo: 'RC-AB3D-9KPX' },
    });
    expect(consumirCodigoPendiente()).toBe('RC-AB3D-9KPX');
  });
});

describe('activar/[codigo]: el enlace rentcheck://activar/<codigo>', () => {
  it('rellena el código ya escrito y NO llama al servidor por sí sola', async () => {
    mockParams = { codigo: 'rc-ab3d-9kpx' };
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
    expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('RC-AB3D-9KPX');
    expect(mockValidar).not.toHaveBeenCalled();
    expect(mockCompletar).not.toHaveBeenCalled();
  });

  it('el usuario toca "Ver mi contrato" para enviarlo', async () => {
    mockParams = { codigo: 'RC-AB3D-9KPX' };
    mockValidar.mockResolvedValueOnce(SIN_CUENTA);
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
    await pulsar(raiz, 'Ver mi contrato');
    expect(mockValidar).toHaveBeenCalledWith('RC-AB3D-9KPX');
    expect(textosDe(raiz).join(' ')).toContain('Hola, Camilo');
  });

  it.each(['xyz', 'RC-AB3D', 'RC-AB3D-9KP0', ''])(
    'un enlace con el código mal formado (%j) muestra "El enlace no es válido. Escribe tu código." y no envía',
    async (malo) => {
      mockParams = { codigo: malo };
      const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
      expect(textosDe(raiz)).toContain('El enlace no es válido. Escribe tu código.');
      expect(campoDe(raiz, 'Código que te dio tu arrendador')?.props.value).toBe('');
      expect(mockValidar).not.toHaveBeenCalled();
    },
  );

  it('sin parámetro (enlace vacío) también muestra el aviso', async () => {
    mockParams = {};
    const { raiz } = await renderizarPantalla(<ActivarConEnlace />);
    expect(textosDe(raiz)).toContain('El enlace no es válido. Escribe tu código.');
  });
});
