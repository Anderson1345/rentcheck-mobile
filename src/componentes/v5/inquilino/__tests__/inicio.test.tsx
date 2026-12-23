// Inicio del inquilino v5 (RD5-7): qué dice en cada uno de los seis casos, la regla 11 sobre la llave,
// el recibo y el cuaderno. Reloj fijo: hoy es el 2 de octubre de 2026.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import MiPanel from '../../../../../app/(inquilino)/(pestanas)/mi-panel';
import type { PeriodoCuenta } from '../../../../api/contratos';
import { ContratoSeleccionadoProvider } from '../../../../inquilino/ContratoSeleccionado';
import { crearToken } from '../../../../pruebas/crearToken';
import { hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import type { DatosSesion } from '../../../../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockCompartir = jest.fn();
const mockDescargar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../../../Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('../../../../api/cliente', () => ({
  ...jest.requireActual('../../../../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a) },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const resumen = (estado = 'ACTIVO') => ({
  id: 'c1',
  estado,
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: estado === 'ACTIVO' ? 'al_dia' : null,
});
const PANEL = {
  contrato_id: 'c1',
  estado: 'ACTIVO',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  dias_restantes: 400,
  canon_vigente_centavos: 150_000_000,
  estado_pago: 'al_dia',
  proximo_periodo: null,
  periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
};
const DETALLE = {
  contratoId: 'c1',
  unidad: { id: 'u1', foto_principal_url: null },
  estado: 'ACTIVO',
  datos_recaudo: 'Bancolombia ahorros 123-456',
  arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: '@marta.rios' },
};
const periodo = (mes: string, estado: PeriodoCuenta['estado'], aprobado = 0): PeriodoCuenta => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 150_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});
const pago = (id: string, mes: string, estado: string, extra: object = {}) => ({
  id,
  periodo: `${mes}-01T00:00:00.000Z`,
  estado,
  monto_centavos: 150_000_000,
  fecha_reportada: `${mes}-03T00:00:00.000Z`,
  creado_en: `${mes}-03T15:00:00.000Z`,
  motivo_rechazo: null,
  mensaje_rechazo: null,
  comprobante_url: null,
  comprobante_tipo: null,
  contrato: { unidad: { foto_principal_url: null } },
  ...extra,
});

let rutas: Record<string, unknown> = {};
function programar(periodos: PeriodoCuenta[], pagos: object[] = [], extra: object = {}) {
  rutas = {
    '/inquilino/contratos': [resumen()],
    '/inquilino/contratos/c1/panel': PANEL,
    '/inquilino/contratos/c1': DETALLE,
    '/inquilino/contratos/c1/estado-cuenta': { estadoPago: 'al_dia', periodos },
    '/pagos/mios?contratoId=c1': pagos,
    '/inquilino/contratos/c1/recibos': [],
    '/inquilino/alertas/conteo': { no_leidas: 0 },
    ...extra,
  };
}

beforeEach(() => {
  mockGet.mockReset();
  mockPush.mockReset();
  mockCompartir.mockReset();
  mockDescargar.mockReset().mockResolvedValue({ status: 200, uri: 'file:///cache/r.pdf' });
  mockGet.mockImplementation(async (url: string) => {
    const valor = rutas[url];
    if (valor === undefined) throw new Error(`Ruta inesperada: ${url}`);
    if (valor instanceof Error) throw valor;
    return valor;
  });
  fijarReloj();
});
afterEach(() => restaurarReloj());

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 15));
  });
const montar = async () => {
  const { raiz } = await renderizarPantalla(
    <ContratoSeleccionadoProvider>
      <MiPanel />
    </ContratoSeleccionadoProvider>,
    sesion,
  );
  await esperar();
  return raiz;
};
const todo = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const tocable = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  )[0];
const pulsar = async (raiz: ReactTestRenderer, etiqueta: string) => {
  await act(async () => tocable(raiz, etiqueta).props.onPress());
  await esperar();
};
const hay = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID).length > 0;
const ventana = (raiz: ReactTestRenderer) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'bloque-mes')[0];
const hayVentana = (raiz: ReactTestRenderer, estado: string) =>
  ventana(raiz).findAll((n) => n.props.testID === `ventana-${estado}`).length > 0;

describe('Inicio del inquilino: los seis casos', () => {
  it('en revisión: lo que envió, con su miniatura, monto y fecha; sin llave', async () => {
    programar(
      [periodo('2026-09', 'EN_REVISION'), periodo('2026-10', 'PENDIENTE')],
      [
        pago('p1', '2026-09', 'PENDIENTE', {
          comprobante_url: 'https://b.test/p1.jpg?token=A',
          comprobante_tipo: 'IMAGEN',
        }),
      ],
    );
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Septiembre está en revisión');
    expect(t).toContain('Marta está revisando el comprobante que enviaste.');
    expect(t).toContain('$ 1.500.000');
    expect(t).toContain('Enviado el 03/09/2026');
    expect(hayVentana(raiz, 'revision')).toBe(true);
    const miniatura = raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Comprobante que enviaste' && n.props.source,
    )[0];
    expect(miniatura.props.cachePolicy).toBe('memory');
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
  });

  it('por pagar: fecha límite, la llave con «Copiar» y «Enviar comprobante» del mes', async () => {
    programar([periodo('2026-09', 'PAGADO', 150_000_000), periodo('2026-10', 'PENDIENTE')]);
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Octubre: paga antes del 5 de octubre');
    expect(t).toContain('Faltan 3 días.');
    expect(t).toContain('Transfiere a Marta');
    expect(t).toContain('@marta.rios');
    expect(t).toContain('Bancolombia ahorros 123-456');
    expect(tocable(raiz, 'Copiar llave Bre-B')).toBeTruthy();
    expect(hayVentana(raiz, 'sinReportar')).toBe(true);
    await pulsar(raiz, 'Enviar comprobante');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('vencido: el mes más antiguo, en la frase y en la ventana', async () => {
    programar([periodo('2026-09', 'VENCIDO'), periodo('2026-10', 'PENDIENTE')]);
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Septiembre está vencido');
    expect(t).toContain('Se pagaba el 5 de septiembre. Vencido hace 27 días.');
    expect(t).toContain('@marta.rios');
    expect(hayVentana(raiz, 'mora')).toBe(true);
  });

  it('pagado: recibo en papel con sello y «Descargar recibo» pide el recibo justo antes', async () => {
    programar(
      [periodo('2026-09', 'PAGADO', 150_000_000)],
      [pago('p9', '2026-09', 'APROBADO')],
      {
        '/inquilino/contratos/c1/recibos': [
          {
            pago_id: 'p9',
            periodo: '2026-09-01T00:00:00.000Z',
            monto_centavos: 150_000_000,
            recibo: {
              numero: 123,
              etiqueta: 'R-000123',
              emitido_en: '2026-09-04T15:00:00.000Z',
              url_firmada: 'https://b.test/r.pdf?token=LISTA',
            },
          },
        ],
        '/inquilino/contratos/c1/pagos/p9/recibo': {
          etiqueta: 'R-000123',
          url_firmada: 'https://b.test/r.pdf?token=NUEVA',
        },
      },
    );
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Septiembre está pagado');
    expect(t).toContain('Recibo de arriendo');
    expect(t).toContain('R-000123');
    expect(t).toContain('PAGADO');
    expect(hay(raiz, 'papel')).toBe(true);
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    await pulsar(raiz, 'Descargar recibo');
    expect(mockDescargar.mock.calls[0][0]).toContain('NUEVA');
    expect(mockCompartir).toHaveBeenCalled();
  });

  it('parcial: lo que falta según el estado de cuenta, la llave y «Enviar comprobante»', async () => {
    programar([periodo('2026-09', 'PARCIAL', 100_000_000)]);
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Septiembre está pagado en parte');
    expect(t).toContain('Marta aprobó $ 1.000.000. Faltan $ 500.000 para completar el arriendo.');
    expect(t).toContain('@marta.rios');
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(true);
    expect(hayVentana(raiz, 'parcial')).toBe(true);
  });

  it('comprobante rechazado sobre un mes vencido: motivo, mensaje y la ventana sigue en mora', async () => {
    programar(
      [periodo('2026-09', 'VENCIDO')],
      [
        pago('p1', '2026-09', 'RECHAZADO', {
          motivo_rechazo: 'MONTO_NO_COINCIDE',
          mensaje_rechazo: 'Faltan $ 300.000',
        }),
      ],
    );
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Comprobante rechazado');
    expect(t).toContain('Motivo de Marta');
    expect(t).toContain('El monto no coincide');
    expect(t).toContain('“Faltan $ 300.000”');
    expect(t).toContain('Revisa en tu banco que el dinero salió');
    expect(hayVentana(raiz, 'mora')).toBe(true);
    await pulsar(raiz, 'Enviar otro comprobante');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-09-01' },
    });
  });
});

describe('Inicio del inquilino: la llave (regla 11), la foto y el cuaderno', () => {
  const sinLlave = (raiz: ReactTestRenderer) => {
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    expect(todo(raiz)).not.toContain('@marta.rios');
    expect(todo(raiz)).not.toContain('Bancolombia');
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
  };

  it('contrato Programado: cuándo empieza, sin llave ni «Enviar comprobante»', async () => {
    programar([], [], {
      '/inquilino/contratos': [resumen('PROGRAMADO')],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: false,
        programado: true,
        estado: 'PROGRAMADO',
        fecha_inicio: '2027-02-01T00:00:00.000Z',
        fecha_fin: '2028-01-31T00:00:00.000Z',
      },
    });
    const raiz = await montar();
    expect(todo(raiz)).toContain('Tu contrato empieza el 1 de febrero de 2027');
    sinLlave(raiz);
  });

  it('contrato Cancelado: aunque el servidor mandara datos, no se muestran', async () => {
    programar([], [], {
      '/inquilino/contratos': [resumen('CANCELADO')],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: true,
        estado: 'CANCELADO',
        periodos_vencidos: {
          cantidad: 1,
          total_pendiente_centavos: 150_000_000,
          periodos: [
            {
              periodo: '2026-09-01T00:00:00.000Z',
              fecha_limite: '2026-09-05T00:00:00.000Z',
              monto_centavos: 150_000_000,
              estado: 'VENCIDO',
              referencia: 'REF-SEPT0-AAAAA',
            },
          ],
        },
      },
    });
    const raiz = await montar();
    await esperar();
    sinLlave(raiz);
  });

  it('da prioridad a la foto del contrato y la renueva una sola vez desde su detalle', async () => {
    const detalleConFoto = (uri: string) => ({
      ...DETALLE,
      unidad: { id: 'u1', foto_principal_url: uri },
    });
    const ruta = '/inquilino/contratos/c1';
    const pagosRuta = '/pagos/mios?contratoId=c1';
    programar(
      [periodo('2026-10', 'PENDIENTE')],
      [pago('p1', '2026-09', 'APROBADO', {
        contrato: { unidad: { foto_principal_url: 'https://b.test/pagos.jpg' } },
      })],
      { [ruta]: detalleConFoto('https://b.test/contrato.jpg?token=A') },
    );
    const raiz = await montar();
    const imagen = () => raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Foto de tu vivienda' && n.props.source && n.props.onError,
    )[0];
    expect(imagen().props.source.uri).toBe('https://b.test/contrato.jpg?token=A');
    expect(imagen().props.cachePolicy).toBe('memory');

    rutas[ruta] = detalleConFoto('https://b.test/contrato.jpg?token=B');
    await act(async () => imagen().props.onError());
    await esperar();
    expect(imagen().props.source.uri).toBe('https://b.test/contrato.jpg?token=B');
    expect(mockGet.mock.calls.filter(([url]) => url === ruta)).toHaveLength(2);
    expect(mockGet.mock.calls.filter(([url]) => url === pagosRuta)).toHaveLength(1);

    await act(async () => imagen().props.onError());
    await esperar();
    expect(hay(raiz, 'franja-foto-respaldo')).toBe(true);
    expect(mockGet.mock.calls.filter(([url]) => url === ruta)).toHaveLength(2);
  });

  it('si el contrato no trae foto, la franja usa la de los pagos; sin ella, el respaldo', async () => {
    programar(
      [periodo('2026-10', 'PENDIENTE')],
      [
        pago('p1', '2026-09', 'APROBADO', {
          contrato: { unidad: { foto_principal_url: 'https://b.test/u1.jpg?token=F' } },
        }),
      ],
    );
    const con = await montar();
    expect(
      con.root.findAll((n) => n.props.source?.uri === 'https://b.test/u1.jpg?token=F').length,
    ).toBeGreaterThan(0);
    expect(hay(con, 'franja-foto-respaldo')).toBe(false);

    programar([periodo('2026-10', 'PENDIENTE')]);
    const sin = await montar();
    expect(hay(sin, 'franja-foto-respaldo')).toBe(true);
  });

  it('«Tu cuaderno de pagos»: solo los 4 meses más recientes y la fila del contrato', async () => {
    programar([
      ...['05', '06', '07', '08', '09'].map((m) => periodo(`2026-${m}`, 'PAGADO', 150_000_000)),
      periodo('2026-10', 'PENDIENTE'),
    ]);
    const raiz = await montar();
    expect(todo(raiz)).toContain('Tu cuaderno de pagos');
    for (const mes of ['07', '08', '09', '10']) {
      expect(tocable(raiz, `${{ '07': 'Julio', '08': 'Agosto', '09': 'Septiembre', '10': 'Octubre' }[mes]} de 2026: ${mes === '10' ? 'Por pagar' : 'Pagado'}, $ 1.500.000`)).toBeTruthy();
    }
    expect(hay(raiz, 'fila-libro-2026-06-01')).toBe(false);
    await pulsar(raiz, 'Contrato hasta el 31 de diciembre de 2027');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
  });

  it('si falla el estado de cuenta: aviso y «Reintentar»', async () => {
    programar([], [], { '/inquilino/contratos/c1/estado-cuenta': new Error('sin red') });
    const raiz = await montar();
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
    rutas['/inquilino/contratos/c1/estado-cuenta'] = {
      estadoPago: 'al_dia',
      periodos: [periodo('2026-10', 'PENDIENTE')],
    };
    await act(async () => {
      raiz.root
        .findAll(
          (n) =>
            n.props.accessibilityRole === 'button' &&
            typeof n.props.onPress === 'function' &&
            n.findAll((h) => h.props.children === 'Reintentar').length > 0,
        )[0]
        .props.onPress();
    });
    await esperar();
    expect(todo(raiz)).toContain('Octubre: paga antes del 5 de octubre');
  });
});
