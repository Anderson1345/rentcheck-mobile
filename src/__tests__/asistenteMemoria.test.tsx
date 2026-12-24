// La conversación del asistente vive fuera de la pantalla, solo en memoria (IA2-A, ajuste A).
import { ScrollView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import type { RespuestaAutenticacion } from '../api/auth';
import { ErrorSinConexion } from '../api/cliente';
import { duenoDe, leerAsistente } from '../asistente/memoria';
import { PantallaAsistente } from '../componentes/v6/asistente/PantallaAsistente';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, campoDe, escribirEn, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { Controlador } from '../pruebas/pantallas';
import { SesionProvider } from '../sesion/SesionProvider';
import type { DatosSesion, RolSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockEnviar = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../api/asistente', () => ({
  ...jest.requireActual('../api/asistente'),
  enviarMensajeAsistente: (...a: unknown[]) => mockEnviar(...a),
}));

const TOKEN = crearToken({ id: 'a1', exp: 4_102_444_800 });
const sesion: DatosSesion = {
  token: TOKEN,
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const otraCuenta = {
  access_token: crearToken({ id: 'a2', exp: 4_102_444_800 }),
  arrendador: { id: 'a2', nombre: 'Otra Persona', correo: 'otra@ejemplo.com' },
} as unknown as RespuestaAutenticacion;

const CAMPO = 'Escribe tu pregunta';
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const respuesta = (texto: string) => ({ respuesta: texto, acciones: [], herramientas_usadas: [] });

/** Abre la pantalla otra vez con la MISMA sesión (salir y volver, sin arrancar la app de nuevo). */
async function abrir(controlador: Controlador, rol: RolSesion = 'arrendador') {
  const cliente = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  // El proveedor arranca la sesión al montarse; aquí la app ya estaba abierta.
  const abierta = { ...controlador, arrancar: async () => undefined };
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(
      <QueryClientProvider client={cliente}>
        <SesionProvider controlador={abierta}>
          <PantallaAsistente rol={rol} />
        </SesionProvider>
      </QueryClientProvider>,
    );
  });
  return raiz;
}

async function enviar(raiz: ReactTestRenderer, texto: string) {
  await escribirEn(raiz, CAMPO, texto);
  await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
  await esperar();
}

const iniciar = () => renderizarPantalla(<PantallaAsistente rol="arrendador" />, sesion);
const cerrarPantalla = (raiz: ReactTestRenderer) => act(async () => raiz.unmount());

beforeEach(() => {
  mockEnviar.mockReset();
  mockEnviar.mockImplementation(async ({ mensaje }: { mensaje: string }) => respuesta(`Eco: ${mensaje}`));
});

it('salir y volver: siguen los mensajes, lo escrito sin enviar y el historial', async () => {
  const { raiz, controlador } = await iniciar();
  await enviar(raiz, 'uno');
  await escribirEn(raiz, CAMPO, 'a medias');
  await cerrarPantalla(raiz);

  const otra = await abrir(controlador);
  expect(textosDe(otra)).toEqual(expect.arrayContaining(['uno', 'Eco: uno']));
  expect(campoDe(otra, CAMPO)?.props.value).toBe('a medias');
  await enviar(otra, 'dos');
  expect(mockEnviar.mock.calls[1][0].historial).toEqual([
    { autor: 'USUARIO', texto: 'uno' },
    { autor: 'ASISTENTE', texto: 'Eco: uno' },
  ]);
});

it('una respuesta que llega con la pantalla cerrada queda en la conversación, sin envíos dobles al volver', async () => {
  let responder!: (valor: unknown) => void;
  mockEnviar.mockReturnValueOnce(new Promise((r) => (responder = r)));
  const { raiz, controlador } = await iniciar();
  await enviar(raiz, 'uno');
  await cerrarPantalla(raiz);

  // Vuelve mientras aún espera: se ve la espera y no se puede enviar otra vez.
  const otra = await abrir(controlador);
  expect(textosDe(otra)).toContain('Revisando tus datos…');
  await escribirEn(otra, CAMPO, 'uno');
  await act(async () => botonDe(otra, 'Enviando…').props.onPress());
  expect(mockEnviar).toHaveBeenCalledTimes(1);
  await cerrarPantalla(otra);

  await act(async () => responder(respuesta('Llegó tarde')));
  const tercera = await abrir(controlador);
  expect(textosDe(tercera)).toContain('Llegó tarde');
  expect(textosDe(tercera)).not.toContain('Revisando tus datos…');
});

it('un fallo con la pantalla cerrada deja el texto en el campo y el aviso al volver', async () => {
  let fallar!: (razon: unknown) => void;
  mockEnviar.mockReturnValueOnce(new Promise((_, r) => (fallar = r)));
  const { raiz, controlador } = await iniciar();
  await enviar(raiz, 'uno');
  await cerrarPantalla(raiz);
  await act(async () => fallar(new ErrorSinConexion()));
  const otra = await abrir(controlador);
  expect(campoDe(otra, CAMPO)?.props.value).toBe('uno');
  expect(textosDe(otra).join(' ')).toContain('No hay conexión a internet');
});

it('al volver abre en el último turno, sin animación, y no se mueve si solo cambia el alto', async () => {
  const { raiz, controlador } = await iniciar();
  await enviar(raiz, 'uno');
  await enviar(raiz, 'dos');
  await cerrarPantalla(raiz);
  const otra = await abrir(controlador);
  const lista = otra.root.findByType(ScrollView);
  const mover = jest.spyOn(lista.instance, 'scrollTo').mockImplementation(() => undefined);
  const turnos = lista.findAll(
    (n) =>
      typeof n.type === 'string' &&
      typeof n.props.onLayout === 'function' &&
      n.findAll((h) => h.props.accessibilityLabel === 'Tú: dos').length > 0,
  );
  await act(async () => {
    turnos[turnos.length - 1].props.onLayout({ nativeEvent: { layout: { y: 640 } } });
    lista.props.onContentSizeChange(300, 900);
    lista.props.onContentSizeChange(300, 1200);
  });
  expect(mover.mock.calls).toEqual([[{ y: 640, animated: false }]]);
});

describe('se borra', () => {
  const vacia = (id = 'a1') => {
    const { mensajes, campo, enviando } = leerAsistente(duenoDe('arrendador', id));
    return mensajes.length === 0 && campo === '' && !enviando;
  };

  async function conConversacion() {
    const montada = await iniciar();
    await enviar(montada.raiz, 'uno');
    await escribirEn(montada.raiz, CAMPO, 'a medias');
    expect(vacia()).toBe(false);
    return montada;
  }

  it('al cerrar sesión a mano', async () => {
    const { controlador } = await conConversacion();
    await act(async () => controlador.cerrarSesion());
    expect(vacia()).toBe(true);
  });

  it('cuando la sesión vence (401), y la respuesta en curso ya no entra', async () => {
    const { raiz, controlador } = await conConversacion();
    let responder!: (valor: unknown) => void;
    mockEnviar.mockReturnValueOnce(new Promise((r) => (responder = r)));
    await enviar(raiz, 'dos');
    await act(async () => controlador.alRecibir401(TOKEN));
    await act(async () => responder(respuesta('de la sesión anterior')));
    expect(vacia()).toBe(true);
  });

  it('al entrar con otro usuario', async () => {
    const { raiz, controlador } = await conConversacion();
    await cerrarPantalla(raiz);
    await act(async () => controlador.iniciarSesion(otraCuenta));
    expect(vacia()).toBe(true);
    const otra = await abrir(controlador);
    expect(textosDe(otra)).not.toContain('Eco: uno');
  });

  it('al abrir la app de nuevo sobre la misma memoria', async () => {
    const { controlador } = await conConversacion();
    await act(async () => controlador.arrancar());
    expect(vacia()).toBe(true);
  });

  it('y nunca la lee otro rol ni otro usuario, aunque nadie la haya borrado', async () => {
    await conConversacion();
    expect(vacia('a2')).toBe(true);
    expect(leerAsistente(duenoDe('inquilino', 'a1')).mensajes).toHaveLength(0);
  });
});
