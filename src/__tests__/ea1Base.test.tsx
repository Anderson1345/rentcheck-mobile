// EA1 A0: un estado que la app no conoce no tumba una pantalla, y lo nuevo contra un servidor viejo se dice claro.
import Enviado from '../../app/(inquilino)/enviado/[id]';
import Enviados from '../../app/(inquilino)/enviados';
import { crearClienteApi, ErrorApi, ErrorTimeout } from '../api/cliente';
import {
  detalleDeError,
  esCodigo,
  MENSAJE_AUN_NO_DISPONIBLE,
  MENSAJE_ENVIO_INCIERTO,
  MENSAJE_ENVIO_REPETIBLE,
  mensajeDeError,
  mensajeDeErrorEnvio,
} from '../api/errores';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { navegacion } from '../pruebas/navegacion';
import { renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  readAsStringAsync: async () =>
    JSON.stringify({ codigo: 'MES_SIN_TERMINAR', mensaje: 'El resumen sale cuando termina el mes.' }),
  deleteAsync: async () => undefined,
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const pago = (id: string, mes: string, extra: object) => ({
  id,
  contrato_id: 'c1',
  monto_centavos: 150_000_000,
  fecha_reportada: `${mes}-06T00:00:00.000Z`,
  periodo: `${mes}-01T00:00:00.000Z`,
  estado: 'APROBADO',
  motivo_rechazo: null,
  mensaje_rechazo: null,
  comprobante_url: null,
  comprobante_tipo: null,
  periodo_cuenta: null,
  creado_en: `${mes}-06T15:00:00.000Z`,
  ...extra,
});

beforeEach(() => {
  servidor.reiniciar();
  navegacion.reiniciar({ contratoId: 'c1' });
  servidor
    .cuando('GET /inquilino/contratos', [
      {
        id: 'c1',
        estado: 'ACTIVO',
        fecha_inicio: '2026-01-01T00:00:00.000Z',
        fecha_fin: '2027-12-31T00:00:00.000Z',
        unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
        inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
        estado_pago: 'al_dia',
      },
    ])
    .cuando('GET /inquilino/contratos/c1', { contratoId: 'c1', estado: 'ACTIVO', datos_recaudo: null })
    .cuando('GET /inquilino/contratos/c1/estado-cuenta', { estadoPago: 'al_dia', periodos: [] })
    .cuando('GET /pagos/mios?contratoId=c1', [
      pago('p1', '2026-05', { estado: 'ANULADO' }),
      pago('p2', '2026-06', { estado: 'ALGO_NUEVO' }),
      pago('p3', '2026-07', { situacion: 'EN_DESACUERDO' }),
      pago('p4', '2026-08', { situacion: 'CONFIRMADO', concepto: 'SALDO_ANTERIOR' }),
    ]);
});

const montar = (pantalla: React.ReactElement) =>
  renderizarPantalla(<ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>, sesion);

describe('Lo que has enviado', () => {
  it('un pago anulado, uno en desacuerdo, uno del saldo y uno desconocido se ven sin caerse', async () => {
    const { raiz } = await montar(<Enviados />);
    const textos = textosDe(raiz);
    expect(textos).toEqual(expect.arrayContaining(['Mayo', 'Anulado', 'Junio', 'Pago', 'Julio', 'No coinciden']));
    expect(textos).toContain('Saldo de antes');
    expect(textos).not.toContain('Agosto');
  });

  it('el detalle de un pago anulado lo dice', async () => {
    navegacion.reiniciar({ id: 'p1', contratoId: 'c1' });
    const { raiz } = await montar(<Enviado />);
    expect(textosDe(raiz)).toContain('Anularon tu pago de mayo');
  });
});

describe('errores de lo nuevo', () => {
  const api = (status: number, codigo: string | null, mensaje = '', detalles?: unknown) =>
    new ErrorApi({ status, codigo, mensaje, detalles });

  it('una ruta que el servidor viejo no conoce no se dice como «no encontramos»', () => {
    const error = api(404, 'NO_ENCONTRADO', 'Cannot POST /contratos/existente');
    expect(mensajeDeError(error)).toBe(MENSAJE_AUN_NO_DISPONIBLE);
    expect(mensajeDeErrorEnvio(error)).toBe(MENSAJE_AUN_NO_DISPONIBLE);
    expect(mensajeDeError(api(404, 'NO_ENCONTRADO', 'No existe'))).not.toBe(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('sin respuesta, dice si se puede repetir', () => {
    expect(mensajeDeErrorEnvio(new ErrorTimeout())).toBe(MENSAJE_ENVIO_REPETIBLE);
    expect(mensajeDeErrorEnvio(new ErrorTimeout(), false)).toBe(MENSAJE_ENVIO_INCIERTO);
  });

  it('los detalles llevan a la cosa', () => {
    const error = api(409, 'PAGO_POR_REVISAR', '', { pago_id: 'p9' });
    expect(esCodigo(error, 'PAGO_POR_REVISAR')).toBe(true);
    expect(detalleDeError(error, 'pago_id')).toBe('p9');
    expect(detalleDeError(api(409, 'X'), 'pago_id')).toBeNull();
  });
});

describe('cliente: clave de idempotencia y descarga con sesión', () => {
  it('la clave viaja en la cabecera y no pisa el token', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(new Response('{}', { status: 201 }));
    const cliente = crearClienteApi({ baseUrl: 'https://b.test', fetchImpl, obtenerToken: () => 'T' });
    await cliente.post('/x', { a: 1 }, { encabezados: { 'Idempotency-Key': 'K', Authorization: 'otro' } });
    const enviados = new Headers(fetchImpl.mock.calls[0][1].headers);
    expect(enviados.get('Idempotency-Key')).toBe('K');
    expect(enviados.get('Authorization')).toBe('Bearer T');
  });

  it('baja con el token, y un error del servidor llega con su código', async () => {
    const descargarImpl = jest.fn().mockResolvedValueOnce({ status: 200, uri: 'file:///cache/a.pdf' });
    const alRecibir401 = jest.fn();
    const cliente = crearClienteApi({
      baseUrl: 'https://b.test',
      obtenerToken: () => 'T',
      descargarImpl,
      alRecibir401,
    });
    await expect(cliente.descargar('/x.pdf', 'file:///cache/a.pdf')).resolves.toBe('file:///cache/a.pdf');
    expect(descargarImpl.mock.calls[0][2].headers.Authorization).toBe('Bearer T');

    descargarImpl.mockResolvedValueOnce({ status: 409, uri: 'file:///cache/a.pdf' });
    await expect(cliente.descargar('/x.pdf', 'file:///cache/a.pdf')).rejects.toMatchObject({
      status: 409,
      codigo: 'MES_SIN_TERMINAR',
    });
    descargarImpl.mockResolvedValueOnce({ status: 401, uri: 'file:///cache/a.pdf' });
    await expect(cliente.descargar('/x.pdf', 'file:///cache/a.pdf')).rejects.toBeInstanceOf(ErrorApi);
    expect(alRecibir401).toHaveBeenCalledWith('T');
  });
});
