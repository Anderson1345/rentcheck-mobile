// Reintento del asistente (ASIS-A2): "El asistente está muy ocupado" ofrece "Reintentar" con cuenta
// regresiva (detalles.reintentar_en_segundos; 5 s si falta; tope de 60 s) y reenvía el último mensaje sin
// reescribirlo. El límite diario (IA_CUOTA_AGOTADA) NO ofrece reintentar.
import { act } from 'react-test-renderer';

import { ErrorApi } from '../api/cliente';
import { PantallaAsistente } from '../componentes/asistente/PantallaAsistente';
import { crearToken } from '../pruebas/crearToken';
import {
  botonDe,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockEnviar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('../api/asistente', () => ({
  ...jest.requireActual('../api/asistente'),
  enviarMensajeAsistente: (...a: unknown[]) => mockEnviar(...a),
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const CAMPO = 'Escribe tu pregunta';
const OCUPADO = 'El asistente está muy ocupado. Intenta de nuevo en unos segundos.';
const LIMITE = 'Llegaste al límite de consultas del asistente; intenta más tarde';

const ocupado = (segundos?: unknown) =>
  new ErrorApi({
    status: 429,
    codigo: 'IA_PROVEEDOR_OCUPADO',
    mensaje: 'x',
    detalles: segundos === undefined ? undefined : { reintentar_en_segundos: segundos },
  });
const respuesta = (texto: string) => ({ respuesta: texto, acciones: [], herramientas_usadas: [] });

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const todo = (raiz: Raiz) => textosDe(raiz);
const flush = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
const avanzar = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};
const mandar = async (raiz: Raiz, texto: string) => {
  await escribirEn(raiz, CAMPO, texto);
  await act(async () => {
    botonDe(raiz, 'Enviar').props.onPress();
  });
  await flush();
};
const habilitado = (raiz: Raiz, titulo: string) =>
  botonDe(raiz, titulo).props.accessibilityState.disabled === false;
const valorCampo = (raiz: Raiz) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityLabel === CAMPO && typeof n.props.onChangeText === 'function',
  )[0].props.value;

async function montar() {
  const montado = await renderizarPantalla(<PantallaAsistente rol="arrendador" />, sesion);
  // Desde aquí los temporizadores son falsos: la cuenta regresiva se mueve a voluntad.
  jest.useFakeTimers();
  return montado.raiz;
}

beforeEach(() => mockEnviar.mockReset());
afterEach(() => jest.useRealTimers());

describe('Asistente: proveedor ocupado → Reintentar con cuenta regresiva', () => {
  it('muestra el mensaje de "muy ocupado" (no el de límite) y el botón deshabilitado con la cuenta', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(7));
    const raiz = await montar();
    await mandar(raiz, '¿Quién me debe?');
    expect(todo(raiz)).toContain(OCUPADO);
    expect(todo(raiz)).not.toContain(LIMITE);
    expect(hayBoton(raiz, 'Reintentar en 7 s')).toBe(true);
    expect(habilitado(raiz, 'Reintentar en 7 s')).toBe(false);
  });

  it('la cuenta baja cada segundo y al llegar a 0 el botón se habilita', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(3));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(hayBoton(raiz, 'Reintentar en 3 s')).toBe(true);
    await avanzar(1000);
    expect(hayBoton(raiz, 'Reintentar en 2 s')).toBe(true);
    await avanzar(1000);
    expect(hayBoton(raiz, 'Reintentar en 1 s')).toBe(true);
    expect(habilitado(raiz, 'Reintentar en 1 s')).toBe(false);
    await avanzar(1000);
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
    expect(habilitado(raiz, 'Reintentar')).toBe(true);
  });

  it('sin reintentar_en_segundos la espera es de 5 s', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado());
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(hayBoton(raiz, 'Reintentar en 5 s')).toBe(true);
  });

  it('con más de 60 s el tope es 60', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(900));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(hayBoton(raiz, 'Reintentar en 60 s')).toBe(true);
  });

  it('un valor inválido en los detalles también cae en 5 s', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado('mucho'));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(hayBoton(raiz, 'Reintentar en 5 s')).toBe(true);
  });

  it('al tocar Reintentar reenvía EXACTAMENTE el último mensaje, sin que la persona lo reescriba', async () => {
    mockEnviar
      .mockRejectedValueOnce(ocupado(2))
      .mockResolvedValueOnce(respuesta('Te deben $1.500.000.'));
    const raiz = await montar();
    await mandar(raiz, '¿Quién me debe?');
    await avanzar(2000);
    await act(async () => {
      botonDe(raiz, 'Reintentar').props.onPress();
    });
    await flush();
    expect(mockEnviar).toHaveBeenCalledTimes(2);
    expect(mockEnviar.mock.calls[1][0]).toEqual({ mensaje: '¿Quién me debe?' });
    expect(todo(raiz)).toContain('Te deben $1.500.000.');
    // El error y el botón desaparecen, y el campo no queda con el texto repetido.
    expect(todo(raiz)).not.toContain(OCUPADO);
    expect(hayBoton(raiz, 'Reintentar')).toBe(false);
    expect(valorCampo(raiz)).toBe('');
  });

  it('antes de que termine la cuenta, tocar el botón no reenvía nada', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(10));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    await avanzar(4000);
    await act(async () => {
      botonDe(raiz, 'Reintentar en 6 s').props.onPress();
    });
    await flush();
    // El botón está deshabilitado; además, aunque se invoque el manejador a mano antes de tiempo, no se
    // reenvía nada: solo hubo la petición original.
    expect(mockEnviar).toHaveBeenCalledTimes(1);
    expect(habilitado(raiz, 'Reintentar en 6 s')).toBe(false);
  });

  it('si el reintento vuelve a dar "ocupado", empieza otra cuenta regresiva completa', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(2)).mockRejectedValueOnce(ocupado(4));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    await avanzar(2000);
    await act(async () => {
      botonDe(raiz, 'Reintentar').props.onPress();
    });
    await flush();
    expect(hayBoton(raiz, 'Reintentar en 4 s')).toBe(true);
    expect(habilitado(raiz, 'Reintentar en 4 s')).toBe(false);
    expect(todo(raiz)).toContain(OCUPADO);
  });

  it('el reintento usa el historial de siempre (el mensaje fallido no quedó en él)', async () => {
    mockEnviar
      .mockResolvedValueOnce(respuesta('uno'))
      .mockRejectedValueOnce(ocupado(1))
      .mockResolvedValueOnce(respuesta('dos'));
    const raiz = await montar();
    await mandar(raiz, 'primero');
    await mandar(raiz, 'segundo');
    await avanzar(1000);
    await act(async () => {
      botonDe(raiz, 'Reintentar').props.onPress();
    });
    await flush();
    const cuerpo = mockEnviar.mock.calls[2][0] as { mensaje: string; historial: unknown[] };
    expect(cuerpo.mensaje).toBe('segundo');
    expect(cuerpo.historial).toEqual([
      { autor: 'USUARIO', texto: 'primero' },
      { autor: 'ASISTENTE', texto: 'uno' },
    ]);
  });

  it('"Nueva conversación" quita el error y el botón de reintento', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(30)).mockResolvedValueOnce(respuesta('ok'));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(hayBoton(raiz, 'Reintentar en 30 s')).toBe(true);
    // Sin mensajes en la conversación no hay "Nueva conversación"; se envía otro para tenerla.
    await avanzar(30_000);
    await mandar(raiz, 'otro');
    await act(async () => {
      botonDe(raiz, 'Nueva conversación').props.onPress();
    });
    expect(hayBoton(raiz, 'Reintentar')).toBe(false);
  });

  it('el texto fallido sigue disponible en el campo por si la persona prefiere editarlo', async () => {
    mockEnviar.mockRejectedValueOnce(ocupado(5));
    const raiz = await montar();
    await mandar(raiz, '¿Quién me debe?');
    expect(valorCampo(raiz)).toBe('¿Quién me debe?');
    expect(campoDe(raiz, CAMPO)).toBeDefined();
  });
});

describe('Asistente: otros errores NO ofrecen Reintentar', () => {
  it('límite diario (IA_CUOTA_AGOTADA): mensaje de límite y sin botón de reintento', async () => {
    mockEnviar.mockRejectedValueOnce(
      new ErrorApi({ status: 429, codigo: 'IA_CUOTA_AGOTADA', mensaje: 'x' }),
    );
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(todo(raiz)).toContain(LIMITE);
    expect(todo(raiz)).not.toContain(OCUPADO);
    expect(todo(raiz).some((t) => t.startsWith('Reintentar'))).toBe(false);
  });

  it('429 sin código (límite por minuto): "Demasiados intentos seguidos" y sin botón', async () => {
    mockEnviar.mockRejectedValueOnce(new ErrorApi({ status: 429, codigo: null, mensaje: 'x' }));
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(todo(raiz).some((t) => t.startsWith('Demasiados intentos seguidos'))).toBe(true);
    expect(todo(raiz).some((t) => t.startsWith('Reintentar'))).toBe(false);
  });

  it('503: "no está disponible" y sin botón', async () => {
    mockEnviar.mockRejectedValueOnce(
      new ErrorApi({ status: 503, codigo: 'IA_NO_DISPONIBLE', mensaje: 'x' }),
    );
    const raiz = await montar();
    await mandar(raiz, 'hola');
    expect(todo(raiz)).toContain('El asistente no está disponible por ahora');
    expect(todo(raiz).some((t) => t.startsWith('Reintentar'))).toBe(false);
  });
});
