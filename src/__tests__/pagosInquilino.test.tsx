// Pagos del inquilino (E7-A; v6): Mis pagos, cómo pagar, lo que se ha enviado (reemplazados plegados), un comprobante
// enviado y el envío (mes, idempotencia, avisos, errores por código).
import type { ReactNode } from 'react';
import { Alert, Text } from 'react-native';
import { act } from 'react-test-renderer';

import PagosInquilino from '../../app/(inquilino)/(pestanas)/pagos';
import ComoPagar from '../../app/(inquilino)/como-pagar';
import Enviado from '../../app/(inquilino)/enviado/[id]';
import UnMes from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import Enviados from '../../app/(inquilino)/enviados';
import ReportarPago from '../../app/(inquilino)/reportar-pago';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type { EstadoCuenta, PeriodoCuenta } from '../api/contratos';
import type { PagoRespuesta } from '../api/pagos';
import { SelectorFecha } from '../componentes/contratos/SelectorFecha';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { FORMATO_CLAVE_IDEMPOTENCIA } from '../utilidades/idempotencia';
import { crearToken } from '../pruebas/crearToken';
import {
  botonDe,
  campoDe,
  cambiar,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';
import { hoyBogota } from '../utilidades/fechas';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockSubir = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockElegirFoto = jest.fn();
const mockDocumento = jest.fn();
const mockManipular = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();
const mockCopiar = jest.fn();
const mockDismissTo = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    dismissTo: mockDismissTo,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: (...a: unknown[]) => mockCopiar(...a) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: jest.fn(),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegirFoto(...a),
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: (...a: unknown[]) => mockBorrar(...a),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...a: unknown[]) => mockDocumento(...a),
}));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: (...a: unknown[]) => mockManipular(...a) },
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

// ---- Datos ----

const periodo = (iso: string, estado: PeriodoCuenta['estado'], aprobado = 0): PeriodoCuenta => ({
  periodo: `${iso}T00:00:00.000Z`,
  fechaLimite: `${iso.slice(0, 8)}05T00:00:00.000Z`,
  canonVigenteCentavos: 150_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});
const CUENTA: EstadoCuenta = {
  estadoPago: 'en_mora',
  periodos: [
    periodo('2026-09-01', 'PAGADO', 150_000_000),
    periodo('2026-10-01', 'VENCIDO'),
    periodo('2026-11-01', 'EN_REVISION'),
    periodo('2026-12-01', 'PENDIENTE'),
  ],
};

const CONTRATO_DE_PAGO: PagoRespuesta['contrato'] = {
  id: 'c1',
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  canon_centavos: 150_000_000,
  dia_pago: 5,
  forma_pago: 'Transferencia',
  deposito_centavos: null,
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  estado: 'ACTIVO',
  unidad: {
    id: 'u1',
    inmueble_id: 'm1',
    nombre: 'Apto 302',
    tipo: 'APARTAMENTO',
    metros_cuadrados: null,
    numero_habitaciones: null,
    numero_banos: null,
    canon_base_centavos: 150_000_000,
    ocupantes_maximos: null,
    acepta_mascotas: false,
    uso_permitido: 'RESIDENCIAL',
    foto_principal_url: null,
    creado_en: '2026-01-01T00:00:00.000Z',
    inmueble: { id: 'm1', direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  },
  inquilino: { id: 'i1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
};

const pago = (id: string, extra: Partial<PagoRespuesta> = {}): PagoRespuesta => ({
  id,
  arrendador_id: 'a1',
  contrato_id: 'c1',
  monto_centavos: 150_000_000,
  fecha_reportada: '2026-10-06T00:00:00.000Z',
  periodo: '2026-10-01T00:00:00.000Z',
  estado: 'PENDIENTE',
  motivo_rechazo: null,
  mensaje_rechazo: null,
  comprobante_url: null,
  comprobante_tipo: null,
  periodo_cuenta: null,
  referencia: 'REF-AAAAA-BBBBB',
  contrato: CONTRATO_DE_PAGO,
  creado_en: '2026-10-06T15:00:00.000Z',
  actualizado_en: '2026-10-06T15:00:00.000Z',
  ...extra,
});

const resumen = (estado: string) => ({
  id: 'c1',
  estado,
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  unidad: { nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: estado === 'ACTIVO' ? 'en_mora' : null,
});

const datos: {
  estadoContrato: string;
  cuenta: unknown;
  pagos: unknown;
  detalle: unknown;
  panel: unknown;
} = { estadoContrato: 'ACTIVO', cuenta: CUENTA, pagos: [], detalle: {}, panel: {} };

function responder(url: string): Promise<unknown> {
  const mapa: Record<string, unknown> = {
    '/inquilino/mi-arriendo': [],
    // Los servicios y el cierre del mes tienen sus propias pruebas (ea1cMes): aquí, un servidor que no los tiene.
    ...Object.fromEntries(
      ['al-dia?mes=', 'meses/'].flatMap((ruta) =>
        ['2026-09', '2026-10', '2026-11', '2026-12'].map((mes) => [
          `/inquilino/contratos/c1/${ruta}${mes}${ruta === 'meses/' ? '/cierre' : ''}`,
          new ErrorApi({ status: 404, codigo: null, mensaje: 'Cannot GET' }),
        ]),
      ),
    ),
    // RD5-8d: con el lector apagado la app no lee la foto; aquí está activo, como se probaba antes.
    '/auth/capacidades': { ia: { activa: true } },
    '/inquilino/contratos/c1/recibos': [],
    '/inquilino/contratos': [resumen(datos.estadoContrato)],
    '/inquilino/contratos/c1':
      datos.detalle instanceof Error
        ? datos.detalle
        : { fecha_inicio: '2026-01-01T00:00:00.000Z', ...(datos.detalle as object) },
    '/inquilino/contratos/c1/estado-cuenta': datos.cuenta,
    '/inquilino/contratos/c1/panel': datos.panel,
    '/pagos/mios?contratoId=c1': datos.pagos,
  };
  const valor = url in mapa ? mapa[url] : new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

// ---- Ayudas ----

const montar = (pantalla: ReactNode) =>
  renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
type Raiz = Awaited<ReturnType<typeof montar>>['raiz'];
const esperar = (ms = 10) =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, ms));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    const boton =
      raiz.root.findAll(
        (n) =>
          typeof n.props.onPress === 'function' &&
          n.props.accessibilityRole === 'button' &&
          n.props.accessibilityLabel === titulo,
      )[0] ?? botonDe(raiz, titulo);
    boton.props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
const cuantos = (raiz: Raiz, texto: string) => textosDe(raiz).filter((t) => t === texto).length;
let alerta: jest.SpyInstance;
const PDF = {
  canceled: false,
  assets: [
    {
      name: 'recibo.pdf',
      size: 250_000,
      uri: 'file:///cache/DocumentPicker/recibo.pdf',
      mimeType: 'application/pdf',
      lastModified: 1,
    },
  ],
};
/** Toca la ventana de un mes en Mis pagos y devuelve la pantalla de ese mes. */
const abrirMes = async (raiz: Raiz, mes: string) => {
  const ventana = raiz.root.findAll(
    (n) => typeof n.props.onPress === 'function' && n.props.testID === `mes-${mes}`,
  )[0];
  await act(async () => ventana.props.onPress());
  const destino = { pathname: '/mi-contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: mes } };
  expect(mockPush).toHaveBeenLastCalledWith(destino);
  mockParams = destino.params;
  const { raiz: delMes } = await montar(<UnMes />);
  // El contrato, sus cuentas y lo enviado se piden uno después de otro.
  await esperar(60);
  return delMes;
};
const verEnviado = (id: string) => {
  mockParams = { id, contratoId: 'c1' };
  return montar(<Enviado />);
};
const NO_OFRECE_PAGAR = /(^|\| )Pagar /;
/** Elige un mes en «Envía el comprobante». */
const elegirMes = (raiz: Raiz, mes: string) =>
  act(async () => {
    raiz.root
      .findAll((n) => n.props.accessibilityLabel === mes && typeof n.props.onPress === 'function')[0]
      .props.onPress();
  });
const elegirElPdf = (raiz: Raiz) => {
  mockDocumento.mockResolvedValue(PDF);
  return pulsar(raiz, 'Subir PDF');
};

beforeEach(() => {
  jest.restoreAllMocks();
  mockDescargar.mockReset().mockResolvedValue({ status: 200, uri: 'file:///cache/c' });
  mockCompartir.mockReset().mockResolvedValue(undefined);
  mockBorrar.mockReset().mockResolvedValue(undefined);
  mockCopiar.mockReset().mockResolvedValue(true);
  for (const m of [
    mockGet,
    mockSubir,
    mockPush,
    mockBack,
    mockReplace,
    mockElegirFoto,
    mockDocumento,
    mockManipular,
    mockDismissTo,
  ])
    m.mockReset();
  mockGet.mockImplementation(responder);
  // Con una foto, la pantalla pide la lectura con IA: aquí falla (sus casos tienen sus propias pruebas).
  mockSubir.mockImplementation((ruta: string) =>
    ruta === '/pagos/leer-comprobante'
      ? Promise.reject(new ErrorSinConexion())
      : Promise.resolve(pago('nuevo')),
  );
  mockParams = { contratoId: 'c1', periodo: '2026-10-01' };
  datos.estadoContrato = 'ACTIVO';
  datos.cuenta = CUENTA;
  datos.pagos = [];
  datos.detalle = {
    contratoId: 'c1',
    estado: 'ACTIVO',
    datos_recaudo: 'Bancolombia ahorros 123-456',
  };
  datos.panel = {
    contrato_id: 'c1',
    estado: 'ACTIVO',
    fecha_fin: '2027-12-31T00:00:00.000Z',
    dias_restantes: 400,
    canon_vigente_centavos: 150_000_000,
    estado_pago: 'en_mora',
    proximo_periodo: {
      periodo: '2026-10-01T00:00:00.000Z',
      fecha_limite: '2026-10-05T00:00:00.000Z',
      monto_centavos: 150_000_000,
      estado: 'VENCIDO',
    },
    periodos_vencidos: { cantidad: 1, total_pendiente_centavos: 150_000_000 },
  };
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

// ---------------------------------------------------------------------------------------------

describe('pestaña Pagos del inquilino', () => {
  // El plazo de la tarjeta depende de hoy: reloj fijo (2 de octubre de 2026 en Bogotá).
  beforeEach(() => fijarReloj());
  afterEach(() => restaurarReloj());

  const conCuenta = (...periodos: PeriodoCuenta[]) => {
    datos.cuenta = { estadoPago: 'al_dia', periodos };
  };
  const sinVencidos = () => {
    datos.panel = {
      ...(datos.panel as object),
      periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0 },
    };
  };

  it('con dos contratos dice cuál se está viendo y «Cambiar» abre Mis contratos', async () => {
    mockGet.mockImplementation((url: string) =>
      url === '/inquilino/contratos'
        ? Promise.resolve([resumen('ACTIVO'), { ...resumen('ACTIVO'), id: 'c2' }])
        : responder(url),
    );
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).toContain('Apto 302 | Calle 45 # 12-30');
    const pildora = raiz.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        String(n.props.accessibilityLabel ?? '').startsWith('Cambiar de contrato'),
    )[0];
    await act(async () => pildora.props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/mis-contratos');
  });

  it('el mes vencido: monto, estado y un solo «Pagar» con su período', async () => {
    const pagos = await montar(<PagosInquilino />);
    expect(todo(pagos.raiz)).toContain('Debes octubre');
    const raiz = await abrirMes(pagos.raiz, '2026-10');
    expect(todo(raiz)).toContain('$1.500.000');
    expect(cuantos(raiz, 'Pagar octubre')).toBe(1);
    await pulsar(raiz, 'Pagar octubre');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('un mes EN_REVISION: por revisar, nunca como vencido, y se puede reemplazar desde lo enviado', async () => {
    conCuenta(periodo('2026-09-01', 'EN_REVISION'));
    sinVencidos();
    datos.pagos = [pago('p-sep', { periodo: '2026-09-01T00:00:00.000Z' })];
    const pagos = await montar(<PagosInquilino />);
    expect(todo(pagos.raiz)).toContain('Septiembre está por revisar');
    expect(todo(pagos.raiz)).not.toContain('Debes');
    const raiz = await abrirMes(pagos.raiz, '2026-09');
    expect(todo(raiz)).toContain('En revisión');
    expect(todo(raiz)).not.toMatch(NO_OFRECE_PAGAR);
    await act(async () =>
      raiz.root
        .findAll((n) => n.props.testID === 'puerta-ARRIENDO' && typeof n.props.onPress === 'function')[0]
        .props.onPress(),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p-sep', contratoId: 'c1' },
    });
    const enviado = await verEnviado('p-sep');
    expect(hayBoton(enviado.raiz, 'Reemplazar comprobante')).toBe(true);
  });

  it('al día (todo pagado): lo dice y no ofrece pagar', async () => {
    conCuenta(periodo('2026-09-01', 'PAGADO', 150_000_000));
    sinVencidos();
    const pagos = await montar(<PagosInquilino />);
    expect(todo(pagos.raiz)).toContain('Vas al día');
    const raiz = await abrirMes(pagos.raiz, '2026-09');
    expect(todo(raiz)).toContain('Pagado');
    expect(todo(raiz)).not.toMatch(NO_OFRECE_PAGAR);
  });

  it('cómo pagar: el recaudo completo con su botón de copiar', async () => {
    const { raiz } = await montar(<ComoPagar />);
    expect(todo(raiz)).toContain('Bancolombia ahorros 123-456');
    await pulsar(raiz, 'Copiar datos de pago');
    expect(mockCopiar).toHaveBeenCalledWith('Bancolombia ahorros 123-456');
    expect(todo(raiz)).toContain('Datos copiados');
  });

  it('ACTIVO sin datos de recaudo (null): no aparece la línea ni nada que copiar', async () => {
    datos.detalle = { contratoId: 'c1', estado: 'ACTIVO', datos_recaudo: null };
    const { raiz } = await montar(<ComoPagar />);
    expect(todo(raiz)).not.toContain('Bancolombia');
    expect(todo(raiz)).not.toContain('Copiar');
  });

  it('«Ver los comprobantes que enviaste» abre la lista de comprobantes del contrato', async () => {
    const { raiz } = await montar(<PagosInquilino />);
    await pulsar(raiz, 'Ver los comprobantes que enviaste');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/enviados',
      params: { contratoId: 'c1' },
    });
  });

  it('error al cargar los pagos: aviso y "Probar otra vez"', async () => {
    datos.pagos = new ErrorSinConexion();
    const { raiz: pagos } = await montar(<PagosInquilino />);
    const raiz = await abrirMes(pagos, '2026-10');
    expect(todo(raiz)).toContain('No pudimos traer los pagos de este mes');
    datos.pagos = [];
    const antes = llamadasA('/pagos/mios?contratoId=c1');
    await pulsar(raiz, 'Probar otra vez');
    expect(llamadasA('/pagos/mios?contratoId=c1')).toBeGreaterThan(antes);
  });

  it('sin contratos: estado vacío con "Agregar contrato con código"', async () => {
    mockGet.mockImplementation((url: string) =>
      url === '/inquilino/contratos' ? Promise.resolve([]) : responder(url),
    );
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).toContain('Aún no tienes contratos');
    await pulsar(raiz, 'Agregar contrato con código');
    expect(mockPush).toHaveBeenCalledWith('/agregar-contrato');
  });

  // Los meses de un contrato cerrado salen del estado de cuenta; la deuda, del panel (B-88).
  it('contrato VENCIDO con deuda: cada mes vencido se puede pagar con su período', async () => {
    datos.estadoContrato = 'VENCIDO';
    datos.panel = {
      contratoFinalizado: true,
      estado: 'VENCIDO',
      periodos_vencidos: {
        cantidad: 2,
        total_pendiente_centavos: 250_000_000,
        periodos: [
          {
            periodo: '2026-10-01T00:00:00.000Z',
            fecha_limite: '2026-10-05T00:00:00.000Z',
            monto_centavos: 150_000_000,
            estado: 'VENCIDO',
            referencia: 'REF-OCT00-BBBBB',
          },
          {
            periodo: '2026-12-01T00:00:00.000Z',
            fecha_limite: '2026-12-05T00:00:00.000Z',
            monto_centavos: 100_000_000,
            estado: 'PARCIAL',
            referencia: 'REF-DIC00-CCCCC',
          },
        ],
      },
    };
    conCuenta(periodo('2026-10-01', 'VENCIDO'), periodo('2026-12-01', 'PARCIAL', 50_000_000));
    const pagos = await montar(<PagosInquilino />);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/estado-cuenta');
    expect(mockGet).toHaveBeenCalledWith('/inquilino/contratos/c1/panel');
    const raiz = await abrirMes(pagos.raiz, '2026-10');
    expect(cuantos(raiz, 'Pagar octubre')).toBe(1);
    await pulsar(raiz, 'Pagar octubre');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('contrato PROGRAMADO: sin recaudo, sin botón de reportar y sin pedir períodos', async () => {
    datos.estadoContrato = 'PROGRAMADO';
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).not.toContain('Copiar');
    expect(todo(raiz)).not.toMatch(NO_OFRECE_PAGAR);
    expect(todo(raiz)).toContain(
      'Tu contrato empieza el 1 de enero de 2026 | Todavía no hay cobros',
    );
  });
});

describe('Lo que has enviado', () => {
  const filas = (raiz: Raiz) => [
    ...new Set(
      raiz.root
        .findAll((n) => String(n.props.testID ?? '').startsWith('pago-historial-'))
        .map((n) => String(n.props.testID).replace('pago-historial-', '')),
    ),
  ];

  it('del período más reciente al más antiguo, y cada fila abre su comprobante', async () => {
    datos.pagos = [
      pago('p-sep', { estado: 'APROBADO', periodo: '2026-09-01T00:00:00.000Z' }),
      pago('p-nov', { periodo: '2026-11-01T00:00:00.000Z' }),
      pago('p-oct', { estado: 'RECHAZADO' }),
    ];
    const { raiz } = await montar(<Enviados />);
    expect(filas(raiz)).toEqual(['p-nov', 'p-oct', 'p-sep']);
    const t = textosDe(raiz);
    expect(['Noviembre', 'Octubre', 'Septiembre'].map((m) => t.indexOf(m))).toEqual(
      ['Noviembre', 'Octubre', 'Septiembre'].map((m) => t.indexOf(m)).sort((a, b) => a - b),
    );
    await pulsar(raiz, 'Octubre');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p-oct', contratoId: 'c1' },
    });
  });

  it('cada estado y, si fue rechazado, el motivo en texto humano; monto, fecha y mensaje al abrirlo', async () => {
    datos.pagos = [
      pago('p1', {
        estado: 'RECHAZADO',
        motivo_rechazo: 'MONTO_NO_COINCIDE',
        mensaje_rechazo: 'Faltan 50.000',
      }),
      pago('p2', { estado: 'RECHAZADO', motivo_rechazo: 'OTRO', mensaje_rechazo: 'Foto borrosa' }),
      pago('p3', { estado: 'APROBADO', periodo: '2026-09-01T00:00:00.000Z' }),
      pago('p4', { estado: 'REEMPLAZADO' }),
      pago('p5', { estado: 'PENDIENTE' }),
    ];
    const { raiz } = await montar(<Enviados />);
    const t = todo(raiz);
    expect(t).toContain('No lo aprobaron. El monto no coincide');
    expect(t).toContain('Aprobado');
    expect(t).toContain('Por revisar');
    // El reemplazado está plegado: se ve al desplegar su grupo.
    expect(t).not.toContain('Enviaste otro después');
    await pulsar(raiz, 'Ver 1 comprobante reemplazado');
    expect(todo(raiz)).toContain('Enviaste otro después');
    // OTRO: sin un texto de motivo inventado.
    expect(t).not.toContain('Otro motivo');

    const p1 = todo((await verEnviado('p1')).raiz);
    expect(p1).toContain('$1.500.000');
    expect(p1).toContain('6 de octubre de 2026');
    expect(p1).toContain('El monto no coincide');
    expect(p1).toContain('Faltan 50.000');
    const p2 = todo((await verEnviado('p2')).raiz);
    expect(p2).toContain('Foto borrosa');
    expect(p2).not.toContain('Otro motivo');
  });

  it('reemplazados plegados por período; lo demás nunca se oculta', async () => {
    datos.pagos = [
      pago('oct-revision', { estado: 'PENDIENTE', creado_en: '2026-10-06T15:00:00.000Z' }),
      pago('oct-r1', { estado: 'REEMPLAZADO', creado_en: '2026-10-03T15:00:00.000Z' }),
      pago('oct-r2', { estado: 'REEMPLAZADO', creado_en: '2026-10-04T15:00:00.000Z' }),
      pago('sep-aprobado', { estado: 'APROBADO', periodo: '2026-09-01T00:00:00.000Z' }),
      pago('ago-rechazado', { estado: 'RECHAZADO', periodo: '2026-08-01T00:00:00.000Z' }),
    ];
    const { raiz } = await montar(<Enviados />);
    expect(filas(raiz)).toEqual(['oct-revision', 'sep-aprobado', 'ago-rechazado']);
    await pulsar(raiz, 'Ver 2 comprobantes reemplazados');
    expect(cuantos(raiz, 'Enviaste otro después')).toBe(2);
    expect(filas(raiz)).toHaveLength(5);
    await pulsar(raiz, 'Ocultar 2 comprobantes reemplazados');
    expect(filas(raiz)).toHaveLength(3);
  });

  it('un rechazo anterior a B0.6-A1 (sin motivo ni mensaje) no inventa nada', async () => {
    datos.pagos = [pago('p1', { estado: 'RECHAZADO' })];
    const INVENTO = /El monto no coincide|No se ve el pago|no se lee|Motivo/;
    const lista = todo((await montar(<Enviados />)).raiz);
    expect(lista).toContain('No lo aprobaron');
    expect(lista).not.toMatch(INVENTO);
    const { raiz } = await verEnviado('p1');
    expect(todo(raiz)).toContain('No aprobaron tu pago de octubre');
    expect(todo(raiz)).not.toMatch(INVENTO);
    expect(raiz.root.findAll((n) => n.props.testID === 'motivo-rechazo')).toHaveLength(0);
  });

  it('vacío: dice que aún no ha enviado, y el mes por pagar se sigue pudiendo pagar', async () => {
    const vacio = await montar(<Enviados />);
    expect(todo(vacio.raiz)).toContain('Aún no has enviado comprobantes');
    const pagos = await montar(<PagosInquilino />);
    const raiz = await abrirMes(pagos.raiz, '2026-10');
    expect(hayBoton(raiz, 'Pagar octubre')).toBe(true);
  });

  it('error: aviso y "Probar otra vez"', async () => {
    datos.pagos = new ErrorSinConexion();
    const { raiz } = await montar(<Enviados />);
    expect(todo(raiz)).toMatch(/No pudimos traer/);
    datos.pagos = [pago('p1')];
    await pulsar(raiz, 'Probar otra vez');
    expect(filas(raiz)).toEqual(['p1']);
  });

  it('un contrato que no es suyo: no se encontró y no se piden sus pagos', async () => {
    mockParams = { contratoId: 'ajeno', id: 'p1' };
    for (const pantalla of [<Enviados key="l" />, <Enviado key="d" />]) {
      const { raiz } = await montar(pantalla);
      expect(todo(raiz)).toContain('No encontramos este contrato');
    }
    expect(mockGet.mock.calls.filter(([u]) => String(u).includes('ajeno'))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------

// Sin el detalle del contrato no se sabe el nombre: se dice «tu arrendador».
const ENVIAR = 'Enviar a tu arrendador';

describe('formulario de reporte de pago', () => {
  it('el botón de enviar, con a quién le llega, queda en la barra fija', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(textosDe(raiz)).toContain('Envía el comprobante');
    expect(todo(raiz)).toContain('Octubre: $1.500.000');
    await elegirElPdf(raiz);
    // El botón principal vive en la barra fija, no dentro del contenido que se desplaza.
    const barra = raiz.root.findByProps({ testID: 'accion-fija' });
    expect(barra.findAll((n) => n.props.children === ENVIAR).length).toBeGreaterThan(0);
    const desplazable = raiz.root.findAll(
      (n) => n.props.keyboardShouldPersistTaps === 'handled',
    )[0];
    expect(desplazable.findAll((n) => n.props.children === ENVIAR).length).toBe(0);
  });

  it('preselecciona el período del parámetro y precarga el monto con el saldo del período', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(todo(raiz)).toContain('Octubre: $1.500.000');
    await elegirElPdf(raiz);
    expect(campoDe(raiz, 'Cuánto pagaste')?.props.value).toBe('1.500.000');
    expect(todo(raiz)).toContain('De octubre faltan $1.500.000');
  });

  const elMes = (raiz: Raiz) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.testID === 'resumen-periodo')[0]
      .findAllByType(Text)
      .map((n) => n.props.children);
  const opcion = (raiz: Raiz, mes: string) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityLabel === mes && typeof n.props.onPress === 'function',
    );

  it('el mes arriba con su saldo y fecha límite, y los demás a un toque', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(elMes(raiz)).toEqual(
      expect.arrayContaining(['Octubre: $1.500.000', expect.stringContaining('5 de octubre')]),
    );
    expect(opcion(raiz, 'Diciembre de 2026').length).toBeGreaterThan(0);
  });

  it('la foto se elige con la cámara, de la galería o en PDF; después salen el monto y el día', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(textosDe(raiz)).toContain('Sube la foto o el PDF');
    for (const forma of ['Tomar foto', 'Elegir foto', 'Subir PDF']) {
      expect(hayBoton(raiz, forma)).toBe(true);
    }
    await elegirElPdf(raiz);
    // Lo que ya se sabe va puesto y se puede cambiar.
    expect(respuestaDe(raiz, 'Es el pago de')).toBe('Octubre');
    expect(respuestaDe(raiz, 'Lo pagaste')).toBe('Hoy');
    await cambiar(raiz, 'Lo pagaste');
    expect(raiz.root.findAllByType(SelectorFecha)).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Cuánto pagaste');
    // Sin referencia en el estado de cuenta, no se inventa ninguna.
    expect(todo(raiz)).not.toMatch(/[Rr]eferencia/);
  });

  it('sin parámetro usa proximo_periodo del panel', async () => {
    mockParams = { contratoId: 'c1' };
    datos.panel = {
      ...(datos.panel as object),
      proximo_periodo: {
        periodo: '2026-12-01T00:00:00.000Z',
        fecha_limite: '2026-12-05T00:00:00.000Z',
        monto_centavos: 150_000_000,
        estado: 'PENDIENTE',
      },
    };
    const { raiz } = await montar(<ReportarPago />);
    await esperar();
    expect(elMes(raiz)).toContain('Diciembre: $1.500.000');
    expect(
      raiz.root.findAll(
        (n) =>
          n.props.accessibilityState?.checked === true &&
          n.props.accessibilityLabel === 'Diciembre de 2026',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('el período se puede cambiar entre los reportables y el monto se vuelve a precargar', async () => {
    const { raiz } = await montar(<ReportarPago />);
    // PAGADO no es reportable; los demás sí.
    expect(opcion(raiz, 'Septiembre de 2026')).toHaveLength(0);
    expect(opcion(raiz, 'Noviembre de 2026').length).toBeGreaterThan(0);
    await elegirMes(raiz, 'Diciembre de 2026');
    expect(todo(raiz)).toContain('Diciembre: $1.500.000');
    await elegirElPdf(raiz);
    expect(campoDe(raiz, 'Cuánto pagaste')?.props.value).toBe('1.500.000');
  });

  it('fecha: por defecto hoy, máximo hoy y mínimo el inicio del contrato', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await cambiar(raiz, 'Lo pagaste');
    const selector = raiz.root.findAllByType(SelectorFecha)[0];
    expect(selector.props.valor).toBe(hoyBogota());
    expect(selector.props.maximo).toBe(hoyBogota());
    expect(selector.props.minimo).toBe('2026-01-01');
  });

  it('sin comprobante no hay botón de envío ni se envía nada', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(hayBoton(raiz, ENVIAR)).toBe(false);
    expect(mockSubir).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('El pantallazo de la transferencia o la foto del recibo de consignación.');
  });

  it('monto menor al canon: aviso de pago parcial (no bloquea)', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await escribirEn(raiz, 'Cuánto pagaste', '1000000');
    expect(todo(raiz)).toContain(
      'Es menos de lo que toca. Cuando lo aprueben, el mes quedará pagado en parte.',
    );
    await pulsar(raiz, ENVIAR);
    expect(mockSubir).toHaveBeenCalledTimes(1);
  });

  it('monto mayor al canon: aviso de que no cubre otros meses', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await escribirEn(raiz, 'Cuánto pagaste', '2000000');
    expect(todo(raiz)).toContain('Lo que sobra no paga otros meses: cada mes se envía aparte.');
  });

  it('período EN_REVISION: avisa que el comprobante anterior quedará reemplazado; otro período no', async () => {
    mockParams = { contratoId: 'c1', periodo: '2026-11-01' };
    const { raiz } = await montar(<ReportarPago />);
    expect(todo(raiz)).toContain(
      'Ya enviaste un comprobante para este mes. Si envías otro, reemplaza al anterior.',
    );
    mockParams = { contratoId: 'c1', periodo: '2026-10-01' };
    const otro = await montar(<ReportarPago />);
    expect(todo(otro.raiz)).not.toContain('Ya enviaste un comprobante');
  });

  it('con PDF: muestra nombre y tamaño; «Cambiar el archivo» lo suelta', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(mockDocumento).not.toHaveBeenCalled();
    await elegirElPdf(raiz);
    expect(todo(raiz)).toContain('recibo.pdf');
    expect(todo(raiz)).toContain('244 KB');
    await pulsar(raiz, 'Cambiar el archivo');
    expect(todo(raiz)).not.toContain('recibo.pdf');
  });

  it('R4-A: con foto de la galería: vista previa ampliable y «Cambiar la foto»', async () => {
    mockElegirFoto.mockResolvedValue({
      tipo: 'elegida',
      archivo: { uri: 'file:///cache/g.jpg', name: 'g.jpg', type: 'image/jpeg' },
    });
    const referencia = {
      width: 800,
      height: 600,
      saveAsync: jest
        .fn()
        .mockResolvedValue({ uri: 'file:///cache/g-red.jpg', width: 800, height: 600 }),
    };
    mockManipular.mockReturnValue({
      resize: jest.fn().mockReturnThis(),
      renderAsync: jest.fn().mockResolvedValue(referencia),
    });
    const { raiz } = await montar(<ReportarPago />);
    await pulsar(raiz, 'Elegir foto');
    expect(mockElegirFoto).toHaveBeenCalledWith('galeria');
    expect(
      raiz.root.findAll(
        (n) =>
          n.props.accessibilityLabel === 'Ampliar foto del comprobante' &&
          typeof n.props.onPress === 'function',
      ).length,
    ).toBeGreaterThan(0);
    await pulsar(raiz, 'Cambiar la foto');
    expect(raiz.root.findAll((n) => n.props.testID === 'comprobante-elegido')).toHaveLength(0);
    expect(hayBoton(raiz, 'Elegir foto')).toBe(true);
  });

  it('con foto de la cámara: se reduce antes de subir (JPEG)', async () => {
    mockElegirFoto.mockResolvedValue({
      tipo: 'elegida',
      archivo: { uri: 'file:///cache/f.jpg', name: 'portada.jpg', type: 'image/jpeg' },
    });
    const referencia = {
      width: 1200,
      height: 900,
      saveAsync: jest
        .fn()
        .mockResolvedValue({ uri: 'file:///cache/reducida.jpg', width: 1200, height: 900 }),
    };
    mockManipular.mockReturnValue({
      resize: jest.fn().mockReturnThis(),
      renderAsync: jest.fn().mockResolvedValue(referencia),
    });
    const { raiz } = await montar(<ReportarPago />);
    await pulsar(raiz, 'Tomar foto');
    expect(referencia.saveAsync).toHaveBeenCalledWith({ compress: 0.75, format: 'jpeg' });

    await pulsar(raiz, ENVIAR);
    expect(mockSubir.mock.calls.find(([ruta]) => ruta === '/pagos')?.[2]).toMatchObject({
      uri: 'file:///cache/reducida.jpg',
      type: 'image/jpeg',
    });
  });

  it('envío sin diálogo aparte: cabecera, período, monto en centavos y fecha', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    expect(mockSubir).not.toHaveBeenCalled();
    await pulsar(raiz, ENVIAR);
    expect(alerta).not.toHaveBeenCalled();
    expect(mockSubir).toHaveBeenCalledTimes(1);
    const [ruta, campo, archivo, extras, opciones] = mockSubir.mock.calls[0];
    expect(ruta).toBe('/pagos');
    expect(campo).toBe('comprobante');
    expect(archivo).toMatchObject({ uri: PDF.assets[0].uri, type: 'application/pdf' });
    expect(extras).toEqual({
      contratoId: 'c1',
      monto_centavos: '150000000',
      fecha_reportada: hoyBogota(),
      periodo: '2026-10-01',
    });
    expect(opciones.encabezados['Idempotency-Key']).toMatch(FORMATO_CLAVE_IDEMPOTENCIA);
  });

  it('éxito: mensaje, invalida pagos, estado de cuenta y panel del contrato, y «Ver mis pagos» lleva a Pagos', async () => {
    const { raiz, cliente } = await montar(<ReportarPago />);
    await esperar();
    const invalidar = jest.spyOn(cliente, 'invalidateQueries');
    const antesCuenta = llamadasA('/inquilino/contratos/c1/estado-cuenta');
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    expect(todo(raiz)).toContain('Listo, ya lo enviaste');
    expect(todo(raiz)).toContain('Tu arrendador recibe el aviso de octubre.');
    const claves = invalidar.mock.calls.map(([filtro]) => JSON.stringify(filtro?.queryKey));
    expect(claves).toContain(JSON.stringify(['inquilino', 'contrato', 'c1', 'pagos']));
    expect(claves).toContain(JSON.stringify(['inquilino', 'contrato', 'c1', 'estado-cuenta']));
    expect(claves).toContain(JSON.stringify(['inquilino', 'contrato', 'c1', 'panel']));
    // El estado de cuenta está montado: se vuelve a pedir de inmediato.
    expect(llamadasA('/inquilino/contratos/c1/estado-cuenta')).toBeGreaterThan(antesCuenta);
    await pulsar(raiz, 'Ver mis pagos');
    expect(mockDismissTo).toHaveBeenCalledWith('/pagos');
  });

  it('doble toque en enviar: una sola llamada', async () => {
    mockSubir.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await act(async () => {
      const enviar = raiz.root.findAll(
        (n) =>
          n.props.testID === 'enviar-comprobante' &&
          typeof n.props.onPress === 'function',
      )[0];
      enviar.props.onPress();
      enviar.props.onPress();
    });
    expect(mockSubir).toHaveBeenCalledTimes(1);
  });

  it('sin respuesta: avisa, no reenvía solo y al reintentar usa LA MISMA clave', async () => {
    mockSubir.mockRejectedValueOnce(new ErrorSinConexion()).mockResolvedValueOnce(pago('p1'));
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    expect(mockSubir).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain(
      'No sabemos si el pago se envió. Puedes volver a enviarlo: no se duplicará.',
    );

    await pulsar(raiz, ENVIAR);
    expect(mockSubir).toHaveBeenCalledTimes(2);
    expect(mockSubir.mock.calls[1][4].encabezados['Idempotency-Key']).toBe(
      mockSubir.mock.calls[0][4].encabezados['Idempotency-Key'],
    );
  });

  it('cambiar el monto entre reintentos cambia la clave', async () => {
    mockSubir.mockRejectedValueOnce(new ErrorSinConexion()).mockResolvedValueOnce(pago('p1'));
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    await escribirEn(raiz, 'Cuánto pagaste', '1400000');
    await pulsar(raiz, ENVIAR);
    expect(mockSubir.mock.calls[1][4].encabezados['Idempotency-Key']).not.toBe(
      mockSubir.mock.calls[0][4].encabezados['Idempotency-Key'],
    );
  });

  it('422 IDEMPOTENCY_KEY_REUTILIZADA: pide revisar y la siguiente vez usa una clave nueva', async () => {
    mockSubir
      .mockRejectedValueOnce(
        new ErrorApi({ status: 422, codigo: 'IDEMPOTENCY_KEY_REUTILIZADA', mensaje: 'x' }),
      )
      .mockResolvedValueOnce(pago('p1'));
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    expect(todo(raiz)).toContain(
      'Los datos del pago cambiaron mientras se enviaba. Revísalos y vuelve a enviar.',
    );
    await pulsar(raiz, ENVIAR);
    expect(mockSubir.mock.calls[1][4].encabezados['Idempotency-Key']).not.toBe(
      mockSubir.mock.calls[0][4].encabezados['Idempotency-Key'],
    );
  });

  it('409 SOLICITUD_EN_PROCESO: informa que se procesa y no reenvía solo', async () => {
    mockSubir.mockRejectedValueOnce(
      new ErrorApi({ status: 409, codigo: 'SOLICITUD_EN_PROCESO', mensaje: 'x' }),
    );
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    expect(todo(raiz)).toContain(
      'Tu pago se está procesando. Espera unos segundos y revisa Mis pagos.',
    );
    expect(mockSubir).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      415,
      'ARCHIVO_CONTENIDO_INVALIDO',
      'Ese archivo no es válido. Usa una foto JPG o PNG, o un PDF.',
    ],
    [413, 'CARGA_DEMASIADO_GRANDE', 'El archivo es demasiado grande (máximo 10 MB).'],
    [409, 'PERIODO_YA_PAGADO', 'Ese período ya está pagado.'],
    [409, 'CONTRATO_NO_ACTIVO', 'El contrato no está activo.'],
    [400, 'PERIODO_INVALIDO', 'El período elegido no es válido.'],
    [
      400,
      'FECHA_REPORTADA_ANTERIOR_A_INICIO',
      'La fecha del pago no puede ser anterior al inicio del contrato.',
    ],
    [404, 'NO_ENCONTRADO', 'No encontrado. Puede que ya no exista o que no tengas acceso.'],
  ])('%s %s: mensaje en español, sin texto técnico', async (status, codigo, mensaje) => {
    mockSubir.mockRejectedValueOnce(new ErrorApi({ status, codigo, mensaje: 'técnico' }));
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    expect(todo(raiz)).toContain(mensaje);
    expect(todo(raiz)).not.toContain('técnico');
    expect(hayBoton(raiz, ENVIAR)).toBe(true);
  });

  it('contrato PROGRAMADO: no hay períodos reportables', async () => {
    datos.estadoContrato = 'PROGRAMADO';
    const { raiz } = await montar(<ReportarPago />);
    expect(todo(raiz)).toContain('Este contrato no tiene meses por pagar.');
    expect(hayBoton(raiz, ENVIAR)).toBe(false);
  });

  it('contrato que no es del inquilino (404 del estado de cuenta): "No encontramos este contrato"', async () => {
    datos.cuenta = new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' });
    const { raiz } = await montar(<ReportarPago />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
  });
});

describe('El comprobante enviado', () => {
  const imagenes = (raiz: Raiz) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Comprobante del pago' && n.props.source?.uri,
    );
  const conUrl = (token: string | null, tipo: 'IMAGEN' | 'PDF') => {
    const extension = tipo === 'PDF' ? 'pdf' : 'png';
    datos.pagos = [
      pago('p1', {
        comprobante_url: token ? `https://b.test/s/a.${extension}?token=${token}` : null,
        comprobante_tipo: tipo,
      }),
    ];
  };

  it('sin comprobante_url no hay nada que abrir y lo dice', async () => {
    conUrl(null, 'IMAGEN');
    const { raiz } = await verEnviado('p1');
    expect(todo(raiz)).toContain('Comprobante no disponible');
    expect(hayBoton(raiz, 'Ver grande')).toBe(false);
  });

  it('IMAGEN: al ampliar vuelve a pedir la lista y usa la URL NUEVA (en memoria)', async () => {
    conUrl('VIEJA', 'IMAGEN');
    const { raiz } = await verEnviado('p1');
    expect(imagenes(raiz)[0].props.cachePolicy).toBe('memory');
    const antes = llamadasA('/pagos/mios?contratoId=c1');
    conUrl('NUEVA', 'IMAGEN');
    await pulsar(raiz, 'Ver grande');
    expect(llamadasA('/pagos/mios?contratoId=c1')).toBeGreaterThan(antes);
    for (const imagen of imagenes(raiz)) {
      expect(imagen.props.source.uri).toContain('NUEVA');
      expect(imagen.props.cachePolicy).toBe('memory');
    }
  });

  it('PDF: pide la lista otra vez, descarga con la URL fresca y comparte', async () => {
    conUrl('VIEJA', 'PDF');
    const { raiz } = await verEnviado('p1');
    const antes = llamadasA('/pagos/mios?contratoId=c1');
    conUrl('NUEVA', 'PDF');
    await pulsar(raiz, 'Abrir PDF');
    expect(llamadasA('/pagos/mios?contratoId=c1')).toBeGreaterThan(antes);
    expect(mockDescargar.mock.calls[0][0]).toContain('NUEVA');
    expect(mockCompartir).toHaveBeenCalledWith(
      'file:///cache/c',
      expect.objectContaining({ dialogTitle: 'Compartir comprobante' }),
    );
  });

  it('si el pago ya no trae URL al refrescar: "Comprobante no disponible", sin romper', async () => {
    conUrl('A', 'IMAGEN');
    const { raiz } = await verEnviado('p1');
    conUrl(null, 'IMAGEN');
    await pulsar(raiz, 'Ver grande');
    expect(todo(raiz)).toContain('Comprobante no disponible');
  });
});

// ---------------------------------------------------------------------------------------------
// P1-A1: cómo pagar (llave Bre-B), referencia de pago y contrato cerrado con deuda.

const porEtiquetaP1 = (raiz: Raiz, etiqueta: string) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  );
const copiar = async (raiz: Raiz, etiqueta: string) => {
  await act(async () => {
    porEtiquetaP1(raiz, etiqueta)[0].props.onPress();
  });
  await esperar();
};

describe('P1-A1: cómo pagar y la referencia', () => {
  beforeEach(() => fijarReloj());
  afterEach(() => restaurarReloj());

  const ARRENDADOR = { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: '@marta.rios' };
  const REF = 'REF-7K3QX-M9R2P';
  const conRecaudo = (arrendador: object | undefined, recaudo: string | null) => {
    datos.detalle = {
      contratoId: 'c1',
      estado: 'ACTIVO',
      datos_recaudo: recaudo,
      ...(arrendador ? { arrendador } : {}),
    };
  };
  const conReferencia = (estado: PeriodoCuenta['estado'] = 'VENCIDO') => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [{ ...periodo('2026-10-01', estado), referencia: REF }],
    };
  };

  it('con llave: nombre del arrendador, llave y datos de recaudo; "Copiar llave Bre-B" copia el valor exacto', async () => {
    conRecaudo(ARRENDADOR, 'Bancolombia ahorros 123-456');
    const { raiz } = await montar(<ComoPagar />);
    const t = todo(raiz);
    expect(t).toContain('@marta.rios');
    expect(t).toContain('Bancolombia ahorros 123-456');
    expect(t).not.toContain('aún no registró su llave');
    await copiar(raiz, 'Copiar llave Bre-B');
    expect(mockCopiar).toHaveBeenCalledTimes(1);
    expect(mockCopiar).toHaveBeenCalledWith('@marta.rios');
    expect(todo(raiz)).toContain('Llave copiada');
  });

  it('el botón de los datos de recaudo sigue copiando los datos, no la llave', async () => {
    conRecaudo(ARRENDADOR, 'Bancolombia ahorros 123-456');
    const { raiz } = await montar(<ComoPagar />);
    await copiar(raiz, 'Copiar datos de pago');
    expect(mockCopiar).toHaveBeenCalledWith('Bancolombia ahorros 123-456');
  });

  it('sin llave pero con datos de recaudo: lo avisa y no hay botón de la llave', async () => {
    conRecaudo({ ...ARRENDADOR, llave_breb: null }, 'Bancolombia ahorros 123-456');
    const { raiz } = await montar(<ComoPagar />);
    const t = todo(raiz);
    expect(t).toContain('Tu arrendador aún no registró su llave Bre-B. Usa estos datos.');
    expect(t).toContain('Bancolombia ahorros 123-456');
    expect(porEtiquetaP1(raiz, 'Copiar llave Bre-B')).toHaveLength(0);
  });

  it('sin llave ni datos de recaudo: manda a preguntarle, sin inventar a dónde pagar', async () => {
    conRecaudo({ ...ARRENDADOR, llave_breb: null }, null);
    const { raiz } = await montar(<ComoPagar />);
    const t = todo(raiz);
    expect(t).toContain('Pregúntale a Marta a dónde transferirle.');
    expect(t).not.toContain('aún no registró su llave');
    expect(porEtiquetaP1(raiz, 'Copiar llave Bre-B')).toHaveLength(0);
  });

  it('el período por pagar muestra su referencia con "Copiar" y la indicación de dónde escribirla', async () => {
    conReferencia();
    const { raiz } = await montar(<ComoPagar />);
    const t = todo(raiz);
    expect(t).toContain(REF);
    expect(t).toContain('En la descripción escribe');
    await copiar(raiz, 'Copiar referencia de pago');
    expect(mockCopiar).toHaveBeenCalledWith(REF);
    expect(todo(raiz)).toContain('Referencia copiada');
  });

  it('un período EN_REVISION (comprobante ya enviado) no lleva a pagar ni pide la referencia', async () => {
    conReferencia('EN_REVISION');
    const pagos = await montar(<PagosInquilino />);
    const raiz = await abrirMes(pagos.raiz, '2026-10');
    expect(todo(raiz)).not.toContain(REF);
    expect(todo(raiz)).not.toMatch(NO_OFRECE_PAGAR);
    expect(porEtiquetaP1(raiz, 'Copiar referencia de pago')).toHaveLength(0);
  });
});

describe('P1-A1: contrato cerrado con deuda en la pestaña Pagos (B-88)', () => {
  beforeEach(() => fijarReloj());
  afterEach(() => restaurarReloj());

  const ARRENDADOR = { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: '@marta.rios' };
  const periodoPanel = (iso: string, referencia: string) => ({
    periodo: `${iso}T00:00:00.000Z`,
    fecha_limite: `${iso.slice(0, 8)}05T00:00:00.000Z`,
    monto_centavos: 150_000_000,
    estado: 'VENCIDO',
    referencia,
  });
  const septiembre = periodoPanel('2026-09-01', 'REF-SEPT0-AAAAA');
  const octubre = periodoPanel('2026-10-01', 'REF-OCT00-BBBBB');
  const cerrado = (estado: string, cantidad: number, total: number, periodos: object[]) => {
    datos.estadoContrato = estado;
    const delPanel = periodos as ReturnType<typeof periodoPanel>[];
    datos.cuenta = {
      estadoPago: cantidad > 0 ? 'en_mora' : 'al_dia',
      periodos: delPanel.map((p) => ({
        ...periodo(p.periodo.slice(0, 10), 'VENCIDO'),
        referencia: p.referencia,
      })),
    };
    datos.panel = {
      contratoFinalizado: true,
      estado,
      periodos_vencidos: { cantidad, total_pendiente_centavos: total, periodos },
    };
  };
  const rutasPedidas = () => mockGet.mock.calls.map(([u]) => u as string);

  it('VENCIDO con deuda: los meses que debe, cuánto es cada uno, y la referencia solo del mes que va a pagar', async () => {
    cerrado('VENCIDO', 2, 300_000_000, [octubre, septiembre]);
    datos.detalle = {
      contratoId: 'c1',
      estado: 'VENCIDO',
      datos_recaudo: 'Bancolombia ahorros 123-456',
      arrendador: ARRENDADOR,
    };
    const { raiz } = await montar(<PagosInquilino />);
    expect(rutasPedidas()).toContain('/inquilino/contratos/c1/panel');
    expect(rutasPedidas()).toContain('/inquilino/contratos/c1/estado-cuenta');
    expect(todo(raiz)).toContain('Debes 2 meses');
    expect(todo(raiz)).toContain('Septiembre y octubre');
    expect(todo(await abrirMes(raiz, '2026-09'))).toContain('$1.500.000');
    mockParams = { contratoId: 'c1', periodo: '2026-09-01' };
    const pagar = await montar(<ComoPagar />);
    await esperar();
    expect(todo(pagar.raiz)).toContain('REF-SEPT0-AAAAA');
    expect(todo(pagar.raiz)).not.toContain('REF-OCT00-BBBBB');
  });

  it('permite pagar un mes vencido y muestra cómo pagar con la llave', async () => {
    cerrado('VENCIDO', 2, 300_000_000, [octubre, septiembre]);
    datos.detalle = {
      contratoId: 'c1',
      estado: 'VENCIDO',
      datos_recaudo: 'Bancolombia ahorros 123-456',
      arrendador: ARRENDADOR,
    };
    const pagos = await montar(<PagosInquilino />);
    const raiz = await abrirMes(pagos.raiz, '2026-09');
    expect(cuantos(raiz, 'Pagar septiembre')).toBe(1);
    await pulsar(raiz, 'Pagar septiembre');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-09-01' },
    });
    mockParams = { contratoId: 'c1', periodo: '2026-09-01' };
    const pagar = await montar(<ComoPagar />);
    await esperar(); // el detalle se pide después de leer el panel
    expect(todo(pagar.raiz)).toContain('@marta.rios');
    await pulsar(pagar.raiz, 'Ya pagué');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-09-01' },
    });
  });

  it('TERMINADO_ANTICIPADAMENTE con un período vencido: singular y recaudo visible', async () => {
    cerrado('TERMINADO_ANTICIPADAMENTE', 1, 150_000_000, [octubre]);
    datos.detalle = {
      contratoId: 'c1',
      estado: 'TERMINADO_ANTICIPADAMENTE',
      datos_recaudo: 'Nequi 300 111 2222',
      arrendador: { ...ARRENDADOR, llave_breb: null },
    };
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).toContain('Debes octubre');
    expect(todo(await abrirMes(raiz, '2026-10'))).toContain('$1.500.000');
    mockParams = { contratoId: 'c1', periodo: '2026-10-01' };
    const pagar = await montar(<ComoPagar />);
    await esperar(); // el detalle se pide después de leer el panel
    const t = todo(pagar.raiz);
    expect(t).toContain('Nequi 300 111 2222');
    expect(t).toContain('Tu arrendador aún no registró su llave Bre-B. Usa estos datos.');
  });

  it('cerrado sin deuda: al día, sin pagar ni cómo pagar y sin pedir el detalle', async () => {
    cerrado('VENCIDO', 0, 0, []);
    datos.cuenta = {
      estadoPago: 'al_dia',
      periodos: [periodo('2026-09-01', 'PAGADO', 150_000_000)],
    };
    datos.detalle = {
      contratoId: 'c1',
      estado: 'VENCIDO',
      datos_recaudo: null,
      arrendador: ARRENDADOR,
    };
    const pagos = await montar(<PagosInquilino />);
    expect(todo(pagos.raiz)).toContain('Vas al día');
    expect(todo(pagos.raiz)).not.toContain('Debes');
    expect(rutasPedidas()).not.toContain('/inquilino/contratos/c1');
    const raiz = await abrirMes(pagos.raiz, '2026-09');
    expect(todo(raiz)).not.toMatch(NO_OFRECE_PAGAR);
    mockParams = { contratoId: 'c1', periodo: '2026-10-01' };
    const antes = llamadasA('/inquilino/contratos/c1');
    const pagar = await montar(<ComoPagar />);
    expect(todo(pagar.raiz)).toContain('No tienes nada por pagar');
    expect(todo(pagar.raiz)).not.toMatch(/marta\.rios|Copiar/);
    expect(llamadasA('/inquilino/contratos/c1')).toBe(antes);
  });

  it('PROGRAMADO queda igual: no pide panel, detalle, estado de cuenta ni pagos', async () => {
    datos.estadoContrato = 'PROGRAMADO';
    const { raiz } = await montar(<PagosInquilino />);
    expect(todo(raiz)).toContain('Todavía no hay cobros');
    expect(rutasPedidas()).not.toContain('/inquilino/contratos/c1/panel');
    expect(rutasPedidas()).not.toContain('/inquilino/contratos/c1');
    expect(rutasPedidas()).not.toContain('/inquilino/contratos/c1/estado-cuenta');
    expect(rutasPedidas()).not.toContain('/pagos/mios?contratoId=c1');
  });
});

describe('P1-A1: reportar pago muestra la referencia del período', () => {
  const conReferencias = () => {
    datos.cuenta = {
      ...CUENTA,
      periodos: CUENTA.periodos.map((p) => ({
        ...p,
        referencia: `REF-${p.periodo.slice(5, 7)}XXX-YYYYY`,
      })),
    };
  };

  it('la referencia del período con "Copiar" y el recordatorio "Debe verse en tu comprobante"', async () => {
    conReferencias();
    const { raiz } = await montar(<ReportarPago />);
    const t = todo(raiz);
    expect(t).toContain('REF-10XXX-YYYYY');
    expect(t).toContain('Debe verse en tu comprobante.');
    await copiar(raiz, 'Copiar referencia de pago');
    expect(mockCopiar).toHaveBeenCalledWith('REF-10XXX-YYYYY');
  });

  it('al cambiar de período se muestra la referencia del período elegido', async () => {
    conReferencias();
    const { raiz } = await montar(<ReportarPago />);
    await elegirMes(raiz, 'Diciembre de 2026');
    const t = todo(raiz);
    expect(t).toContain('REF-12XXX-YYYYY');
    expect(t).not.toContain('REF-10XXX-YYYYY');
  });

  it('el envío no cambia: mismo cuerpo y la misma clave de idempotencia', async () => {
    conReferencias();
    const { raiz } = await montar(<ReportarPago />);
    await elegirElPdf(raiz);
    await pulsar(raiz, ENVIAR);
    expect(mockSubir).toHaveBeenCalledTimes(1);
    const [ruta, campo, , extras, opciones] = mockSubir.mock.calls[0];
    expect(ruta).toBe('/pagos');
    expect(campo).toBe('comprobante');
    expect(extras).toEqual({
      contratoId: 'c1',
      monto_centavos: '150000000',
      fecha_reportada: hoyBogota(),
      periodo: '2026-10-01',
    });
    expect(Object.keys(opciones.encabezados)).toEqual(['Idempotency-Key']);
    expect(opciones.encabezados['Idempotency-Key']).toMatch(FORMATO_CLAVE_IDEMPOTENCIA);
  });

  it('contrato cerrado con deuda: reporta el período que llegó por parámetro con su referencia', async () => {
    datos.estadoContrato = 'VENCIDO';
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [
        { ...periodo('2026-09-01', 'VENCIDO'), referencia: 'REF-SEPT0-AAAAA' },
        { ...periodo('2026-10-01', 'VENCIDO'), referencia: 'REF-OCT00-BBBBB' },
      ],
    };
    mockParams = { contratoId: 'c1', periodo: '2026-09-01' };
    const { raiz } = await montar(<ReportarPago />);
    const t = todo(raiz);
    expect(t).toContain('REF-SEPT0-AAAAA');
    expect(t).not.toContain('REF-OCT00-BBBBB');
  });
});
