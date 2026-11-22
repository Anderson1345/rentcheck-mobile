// Recibos y paz y salvo (N1-A): rutas y método de cada función, y el estado 201/200 de la emisión.
import { crearClienteApi } from '../cliente';
import {
  emitirPazYSalvo,
  listarPazYSalvo,
  listarPazYSalvoInquilino,
  listarRecibos,
  obtenerPazYSalvo,
  obtenerPazYSalvoInquilino,
  obtenerRecibo,
  obtenerReciboInquilino,
} from '../recibos';

const mockGet = jest.fn();
const mockPostConEstado = jest.fn();

jest.mock('../cliente', () => ({
  ...jest.requireActual('../cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    postConEstado: (...a: unknown[]) => mockPostConEstado(...a),
  },
}));

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue({});
  mockPostConEstado.mockReset();
});

describe('arrendador', () => {
  it('obtenerRecibo: GET /pagos/:id/recibo', async () => {
    await obtenerRecibo('p1');
    expect(mockGet).toHaveBeenCalledWith('/pagos/p1/recibo');
  });

  it('listarPazYSalvo: GET /contratos/:id/paz-y-salvo', async () => {
    await listarPazYSalvo('c1');
    expect(mockGet).toHaveBeenCalledWith('/contratos/c1/paz-y-salvo');
  });

  it('obtenerPazYSalvo: GET /contratos/:id/paz-y-salvo/:documentoId', async () => {
    await obtenerPazYSalvo('c1', 'd1');
    expect(mockGet).toHaveBeenCalledWith('/contratos/c1/paz-y-salvo/d1');
  });

  it('emitirPazYSalvo: POST /contratos/:id/paz-y-salvo; 201 es nuevo', async () => {
    mockPostConEstado.mockResolvedValue({ status: 201, cuerpo: { id: 'd1' } });
    const r = await emitirPazYSalvo('c1');
    expect(mockPostConEstado).toHaveBeenCalledWith('/contratos/c1/paz-y-salvo');
    expect(r).toEqual({ documento: { id: 'd1' }, creado: true });
  });

  it('emitirPazYSalvo: 200 es "ya existía el de hoy"', async () => {
    mockPostConEstado.mockResolvedValue({ status: 200, cuerpo: { id: 'd1' } });
    expect((await emitirPazYSalvo('c1')).creado).toBe(false);
  });

  it('codifica los ids en la ruta', async () => {
    await obtenerRecibo('a/b');
    expect(mockGet).toHaveBeenCalledWith('/pagos/a%2Fb/recibo');
  });
});

describe('inquilino', () => {
  it('listarRecibos: GET /inquilino/contratos/:id/recibos', async () => {
    await listarRecibos('c1');
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/recibos');
  });

  it('obtenerReciboInquilino: GET /inquilino/contratos/:id/pagos/:pagoId/recibo', async () => {
    await obtenerReciboInquilino('c1', 'p1');
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/pagos/p1/recibo');
  });

  it('listarPazYSalvoInquilino: GET /inquilino/contratos/:id/paz-y-salvo', async () => {
    await listarPazYSalvoInquilino('c1');
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/paz-y-salvo');
  });

  it('obtenerPazYSalvoInquilino: GET /inquilino/contratos/:id/paz-y-salvo/:documentoId', async () => {
    await obtenerPazYSalvoInquilino('c1', 'd1');
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/paz-y-salvo/d1');
  });
});

describe('cliente: solicitarConEstado / postConEstado', () => {
  const respuesta = (status: number, cuerpo: unknown) =>
    jest.fn().mockResolvedValue({ status, text: async () => JSON.stringify(cuerpo) });

  it('devuelve el estado HTTP y el cuerpo (201 y 200)', async () => {
    for (const status of [201, 200]) {
      const fetchImpl = respuesta(status, { id: 'd1' });
      const cliente = crearClienteApi({ baseUrl: 'https://api.test', fetchImpl });
      const r = await cliente.postConEstado<{ id: string }>('/contratos/c1/paz-y-salvo');
      expect(r).toEqual({ status, cuerpo: { id: 'd1' } });
      expect(fetchImpl.mock.calls[0][1].method).toBe('POST');
    }
  });

  it('un error sigue siendo ErrorApi con los detalles del cuerpo', async () => {
    const fetchImpl = respuesta(409, {
      statusCode: 409,
      codigo: 'PAZ_Y_SALVO_NO_PROCEDE',
      mensaje: 'x',
      detalles: { motivo: 'PAGO_EN_REVISION' },
    });
    const cliente = crearClienteApi({ baseUrl: 'https://api.test', fetchImpl });
    await expect(cliente.postConEstado('/contratos/c1/paz-y-salvo')).rejects.toMatchObject({
      status: 409,
      codigo: 'PAZ_Y_SALVO_NO_PROCEDE',
      detalles: { motivo: 'PAGO_EN_REVISION' },
    });
  });
});
