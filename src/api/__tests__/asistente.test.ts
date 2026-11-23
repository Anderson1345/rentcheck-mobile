import { crearClienteApi } from '../cliente';

// El servicio usa el cliente `api` compartido; aquí se prueba con un cliente propio y un fetch falso
// para ver qué se pide (ruta, método, cuerpo, token) y qué errores llegan.
const mockSolicitar = jest.fn();
jest.mock('../cliente', () => ({
  ...jest.requireActual('../cliente'),
  api: { post: (...a: unknown[]) => mockSolicitar(...a) },
}));

import { enviarMensajeAsistente, TIEMPO_ASISTENTE_MS } from '../asistente';

const RESPUESTA = {
  respuesta: 'Te deben $1.500.000.',
  acciones: [
    {
      tipo: 'ABRIR_PANTALLA',
      etiqueta: 'Ver estado de cuenta',
      destino: { objeto: 'ESTADO_CUENTA', contratoId: 'c1' },
    },
  ],
  herramientas_usadas: ['resumen_panel'],
};

beforeEach(() => mockSolicitar.mockReset());

describe('enviarMensajeAsistente', () => {
  it('hace POST /asistente/mensaje con el cuerpo tal cual y devuelve la respuesta', async () => {
    mockSolicitar.mockResolvedValue(RESPUESTA);
    const cuerpo = { mensaje: '¿Quién me debe?', historial: [{ autor: 'USUARIO' as const, texto: 'hola' }] };
    await expect(enviarMensajeAsistente(cuerpo)).resolves.toEqual(RESPUESTA);
    expect(mockSolicitar).toHaveBeenCalledWith('/asistente/mensaje', cuerpo, {
      tiempo: TIEMPO_ASISTENTE_MS,
    });
  });

  it('da más tiempo que una petición normal: un mensaje puede gastar hasta 4 llamadas al modelo', () => {
    expect(TIEMPO_ASISTENTE_MS).toBeGreaterThanOrEqual(60_000);
  });

  it('un error del cliente llega tal cual (la pantalla lo traduce)', async () => {
    const error = new Error('falló');
    mockSolicitar.mockRejectedValue(error);
    await expect(enviarMensajeAsistente({ mensaje: 'x' })).rejects.toBe(error);
  });
});

describe('contrato real del cliente con el servidor', () => {
  it('envía el Bearer, el JSON y respeta el estado 200', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      status: 200,
      text: async () => JSON.stringify(RESPUESTA),
    });
    const cliente = crearClienteApi({
      baseUrl: 'http://servidor.prueba',
      fetchImpl,
      obtenerToken: () => 'token-de-prueba',
    });
    const salida = await cliente.post('/asistente/mensaje', { mensaje: 'hola' });
    expect(salida).toEqual(RESPUESTA);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://servidor.prueba/asistente/mensaje');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-de-prueba');
    expect(init.body).toBe(JSON.stringify({ mensaje: 'hola' }));
  });

  it('un 503 llega como ErrorApi con su status y su código', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      status: 503,
      text: async () => JSON.stringify({ statusCode: 503, codigo: 'IA_NO_DISPONIBLE', mensaje: 'x', message: 'x' }),
    });
    const cliente = crearClienteApi({ baseUrl: 'http://servidor.prueba', fetchImpl, obtenerToken: () => 't' });
    await expect(cliente.post('/asistente/mensaje', { mensaje: 'hola' })).rejects.toMatchObject({
      status: 503,
      codigo: 'IA_NO_DISPONIBLE',
    });
  });
});
