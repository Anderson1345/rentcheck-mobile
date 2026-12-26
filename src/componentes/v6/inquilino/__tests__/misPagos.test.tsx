// «Mis pagos» del inquilino (v6, pantallas 73 a 76): el titular, los meses y qué dice cada uno al tocarlo, lo enviado,
// el recibo, los enlaces viejos y el contrato programado o cerrado. Reloj fijo: 2 de octubre de 2026.
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import PagosInquilino from '../../../../../app/(inquilino)/(pestanas)/pagos';
import Enviado from '../../../../../app/(inquilino)/enviado/[id]';
import Enviados from '../../../../../app/(inquilino)/enviados';
import UnMes from '../../../../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import EstadoCuentaViejo from '../../../../../app/(inquilino)/mi-contrato/[id]/estado-cuenta';
import ReciboInquilino from '../../../../../app/(inquilino)/mi-contrato/[id]/recibo';
import RecibosViejo from '../../../../../app/(inquilino)/mi-contrato/[id]/recibos';
import { ContratoSeleccionadoProvider } from '../../../../inquilino/ContratoSeleccionado';
import { ErrorApi, ErrorSinConexion } from '../../../../api/cliente';
import { crearToken } from '../../../../pruebas/crearToken';
import { renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import type { DatosSesion } from '../../../../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();

let mockParams: Record<string, string> = {};
const mockRedirigir = jest.fn();
jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: unknown }) => {
    mockRedirigir(href);
    return null;
  },
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('../../../../api/cliente', () => ({
  ...jest.requireActual('../../../../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn() },
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const periodo = (mes: string, estado: string, aprobado = 0) => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 130_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
  referencia: `REF-${mes}`,
});

const pago = (id: string, mes: string, estado: string, extra: Record<string, unknown> = {}) => ({
  id,
  contrato_id: 'c1',
  monto_centavos: 130_000_000,
  fecha_reportada: `${mes}-02T00:00:00.000Z`,
  periodo: `${mes}-01T00:00:00.000Z`,
  estado,
  motivo_rechazo: null,
  mensaje_rechazo: null,
  comprobante_url: null,
  comprobante_tipo: null,
  referencia: `REF-${mes}`,
  creado_en: `${mes}-02T15:00:00.000Z`,
  ...extra,
});

const enLista = (pagoId: string, mes: string, etiqueta: string | null, monto = 130_000_000) => ({
  pago_id: pagoId,
  periodo: `${mes}-01T00:00:00.000Z`,
  monto_centavos: monto,
  recibo: etiqueta
    ? { numero: 1, etiqueta, emitido_en: `${mes}-06T15:00:00.000Z`, url_firmada: null }
    : null,
});

const resumen = (estado: string) => ({
  id: 'c1',
  estado,
  fecha_inicio: estado === 'PROGRAMADO' ? '2027-01-01T00:00:00.000Z' : '2025-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  unidad: { nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: estado === 'ACTIVO' ? 'en_mora' : null,
});

const CUENTA = {
  estadoPago: 'en_mora',
  periodos: [
    periodo('2025-12', 'PAGADO', 990_000_000),
    periodo('2026-06', 'PAGADO', 130_000_000),
    periodo('2026-07', 'PARCIAL', 40_000_000),
    periodo('2026-08', 'VENCIDO'),
    periodo('2026-09', 'EN_REVISION'),
    periodo('2026-10', 'PENDIENTE'),
  ],
};

const datos: {
  estado: string;
  cuenta: unknown;
  pagos: unknown;
  recibos: unknown;
  panel: unknown;
  detalle: unknown;
} = { estado: 'ACTIVO', cuenta: CUENTA, pagos: [], recibos: [], panel: {}, detalle: {} };

function responder(url: string): Promise<unknown> {
  const mapa: Record<string, unknown> = {
    '/inquilino/contratos': [resumen(datos.estado)],
    '/inquilino/contratos/c1': datos.detalle,
    '/inquilino/contratos/c1/estado-cuenta': datos.cuenta,
    '/inquilino/contratos/c1/panel': datos.panel,
    '/inquilino/contratos/c1/recibos': datos.recibos,
    '/pagos/mios?contratoId=c1': datos.pagos,
    '/inquilino/contratos/c1/pagos/p-jun/recibo': {
      numero: 1,
      etiqueta: 'R-000061',
      emitido_en: '2026-06-06T15:00:00.000Z',
      url_firmada: 'https://b.test/s/r.pdf?token=FRESCO',
      hash_sha256: 'a'.repeat(64),
      url_verificacion: 'https://api.test/verificar/recibo/A',
    },
  };
  // Los servicios y el cierre del mes tienen sus propias pruebas (ea1cMes): aquí, un servidor que no los tiene.
  if (/\/(al-dia\?mes=|meses\/)/.test(url)) {
    return Promise.reject(new ErrorApi({ status: 404, codigo: null, mensaje: 'Cannot GET' }));
  }
  const valor = url in mapa ? mapa[url] : new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

beforeEach(() => {
  fijarReloj();
  mockParams = {};
  for (const m of [mockGet, mockPush, mockDescargar, mockCompartir, mockRedirigir]) m.mockReset();
  mockGet.mockImplementation(responder);
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/x' });
  mockCompartir.mockResolvedValue(undefined);
  datos.estado = 'ACTIVO';
  datos.cuenta = CUENTA;
  datos.pagos = [
    pago('p-jun', '2026-06', 'APROBADO'),
    pago('p-jul', '2026-07', 'APROBADO', { monto_centavos: 40_000_000 }),
    pago('p-ago', '2026-08', 'RECHAZADO', {
      motivo_rechazo: 'PAGO_NO_VISIBLE',
      mensaje_rechazo: 'No aparece en mi banco',
    }),
    pago('p-sep', '2026-09', 'PENDIENTE', {
      comprobante_url: 'https://b.test/s/c.jpg?token=VIEJO',
      comprobante_tipo: 'IMAGEN',
    }),
  ];
  datos.recibos = [
    enLista('p-jul', '2026-07', 'R-000070', 40_000_000),
    enLista('p-jun', '2026-06', 'R-000061'),
  ];
  datos.panel = {
    contrato_id: 'c1',
    estado: 'ACTIVO',
    puntualidad: { a_tiempo: 8, total: 9 },
    periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 220_000_000, periodos: [] },
  };
  datos.detalle = {
    contratoId: 'c1',
    estado: 'ACTIVO',
    fecha_inicio: '2025-01-01T00:00:00.000Z',
    datos_recaudo: null,
    arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: null },
  };
});
afterEach(() => restaurarReloj());

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 15));
  });
const montar = async (pantalla: ReactElement = <PagosInquilino />) => {
  const { raiz } = await renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
  await esperar();
  return raiz;
};
const todo = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const controles = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === etiqueta ||
        n.findAll((h) => h.props.children === etiqueta).length > 0),
  );
const pulsar = async (raiz: ReactTestRenderer, etiqueta: string) => {
  await act(async () => controles(raiz, etiqueta)[0].props.onPress());
  await esperar();
};
const meses = (raiz: ReactTestRenderer) => [
  ...new Set(
    raiz.root
      .findAll((n) => /^mes-\d{4}-\d{2}$/.test(String(n.props.testID ?? '')))
      .map((n) => String(n.props.testID)),
  ),
];
/** Toca la ventana de un mes y devuelve la pantalla de ese mes. */
const abrir = async (raiz: ReactTestRenderer, mes: string) => {
  const ventana = raiz.root.findAll(
    (n) => n.props.testID === `mes-${mes}` && typeof n.props.onPress === 'function',
  )[0];
  if (!ventana) throw new Error(`No hay ventana de ${mes}`);
  await act(async () => ventana.props.onPress());
  const destino = { pathname: '/mi-contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: mes } };
  expect(mockPush).toHaveBeenLastCalledWith(destino);
  mockParams = destino.params;
  const delMes = await montar(<UnMes />);
  await esperar();
  return delMes;
};
const pagarMes = (mes: string) => ({
  pathname: '/como-pagar',
  params: { contratoId: 'c1', periodo: `${mes}-01` },
});
const enviarA = (mes: string) => ({
  pathname: '/reportar-pago',
  params: { contratoId: 'c1', periodo: `${mes}-01` },
});
const verPago = (id: string) => ({
  pathname: '/enviado/[id]',
  params: { id, contratoId: 'c1' },
});

describe('titular de Mis pagos', () => {
  it('con deuda: cuántos meses y cuáles, según el estado de cuenta; ninguna cifra', async () => {
    const t = todo(await montar());
    expect(t).toContain('Mis pagos');
    expect(t).toContain('Debes 2 meses');
    expect(t).toContain('Julio y agosto');
    expect(t).not.toContain('$');
  });

  it('al día: la puntualidad del servidor', async () => {
    datos.cuenta = {
      estadoPago: 'al_dia',
      periodos: [periodo('2026-08', 'PAGADO', 130_000_000), periodo('2026-09', 'PAGADO', 130_000_000)],
    };
    const t = todo(await montar());
    expect(t).toContain('Has pagado 8 de 9 meses a tiempo');
    expect(t).toContain('Vas al día');
  });

  it('sin puntualidad del servidor no se inventa', async () => {
    datos.panel = { contrato_id: 'c1', estado: 'ACTIVO' };
    datos.cuenta = { estadoPago: 'al_dia', periodos: [periodo('2026-09', 'PAGADO', 130_000_000)] };
    const t = todo(await montar());
    expect(t).toContain('Vas al día');
    expect(t).not.toContain('a tiempo');
  });
});

describe('los meses de Mis pagos', () => {
  it('todos los períodos, del más viejo al más nuevo, y cómo va cada uno sin depender del color', async () => {
    const raiz = await montar();
    expect(meses(raiz)).toEqual(
      ['2025-12', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((m) => `mes-${m}`),
    );
    const seOye = (mes: string) =>
      raiz.root.findAll((n) => n.props.testID === `mes-${mes}` && n.props.accessibilityLabel)[0].props
        .accessibilityLabel;
    expect(seOye('2026-06')).toContain('Pagado');
    expect(seOye('2026-07')).toContain('Lo debes');
    expect(seOye('2026-09')).toContain('Por revisar');
    expect(seOye('2026-10')).toContain('Aún no toca');
  });

  it('más de 12: los viejos quedan detrás de «Ver meses anteriores»', async () => {
    datos.cuenta = {
      estadoPago: 'al_dia',
      periodos: Array.from({ length: 14 }, (_, i) =>
        periodo(
          i < 4 ? `2025-${String(9 + i).padStart(2, '0')}` : `2026-${String(i - 3).padStart(2, '0')}`,
          'PAGADO',
          130_000_000,
        ),
      ),
    };
    const raiz = await montar();
    expect(meses(raiz)).toHaveLength(12);
    await pulsar(raiz, 'Ver meses anteriores');
    expect(meses(raiz)).toHaveLength(14);
  });

  it('PAGADO: cuánto, y tocarlo abre su recibo', async () => {
    const raiz = await abrir(await montar(), '2026-06');
    expect(todo(raiz)).toContain('Arriendo | $1.300.000 | Pagado');
    expect(controles(raiz, 'Pagar junio')).toHaveLength(0);
    await pulsar(raiz, 'Arriendo');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/recibo',
      params: { id: 'c1', pagoId: 'p-jun' },
    });
  });

  it('PAGADO sin recibo en la lista: lo dice y no ofrece uno', async () => {
    const raiz = await abrir(await montar(), '2025-12');
    const t = todo(raiz);
    expect(t).toContain('Todavía no encontramos el recibo de este mes.');
    expect(t).not.toContain('Ver el recibo');
  });

  it('PARCIAL: lo que falta, lo aprobado, el recibo del abono y «Pagar» con su período', async () => {
    const raiz = await abrir(await montar(), '2026-07');
    expect(todo(raiz)).toContain('$1.300.000 | Van $400.000. Faltan $900.000');
    await pulsar(raiz, 'Arriendo');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/recibo',
      params: { id: 'c1', pagoId: 'p-jul' },
    });
    await pulsar(raiz, 'Pagar julio');
    expect(mockPush).toHaveBeenLastCalledWith(pagarMes('2026-07'));
  });

  it('VENCIDO con el último pago rechazado: el motivo a la vista, la fecha límite y pagar', async () => {
    const raiz = await abrir(await montar(), '2026-08');
    const t = todo(raiz);
    expect(t).toContain('Falta. Era hasta el 5 de agosto');
    expect(t).toContain('No se ve el pago');
    await pulsar(raiz, 'No aprobaron tu último envío');
    expect(mockPush).toHaveBeenLastCalledWith(verPago('p-ago'));
    await pulsar(raiz, 'Pagar agosto');
    expect(mockPush).toHaveBeenLastCalledWith(pagarMes('2026-08'));
  });

  it('PENDIENTE sin rechazo: la fecha límite y pagar, sin motivo', async () => {
    const raiz = await abrir(await montar(), '2026-10');
    const t = todo(raiz);
    expect(t).toContain('Hasta el 5 de octubre');
    expect(t).not.toContain('No aprobaron');
    await pulsar(raiz, 'Pagar octubre');
    expect(mockPush).toHaveBeenLastCalledWith(pagarMes('2026-10'));
  });

  it('EN_REVISION: por cuánto, y tocarlo abre lo que envió; no ofrece pagar', async () => {
    const raiz = await abrir(await montar(), '2026-09');
    expect(todo(raiz)).toContain('$1.300.000 | En revisión');
    expect(controles(raiz, 'Pagar septiembre')).toHaveLength(0);
    await pulsar(raiz, 'Arriendo');
    expect(mockPush).toHaveBeenLastCalledWith(verPago('p-sep'));
  });

  it('contrato cerrado: solo se puede pagar en los meses vencidos', async () => {
    datos.estado = 'VENCIDO';
    datos.detalle = { ...(datos.detalle as object), estado: 'VENCIDO' };
    datos.panel = {
      contratoFinalizado: true,
      estado: 'VENCIDO',
      periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 220_000_000, periodos: [] },
    };
    const raiz = await montar();
    expect(controles(await abrir(raiz, '2026-08'), 'Pagar agosto').length).toBeGreaterThan(0);
    for (const mes of ['2026-10', '2026-09', '2026-06']) {
      expect(todo(await abrir(raiz, mes))).not.toMatch(/\| Pagar /);
    }
  });

  it('contrato PROGRAMADO: cuándo empieza, sin cobros y sin pedir nada del contrato', async () => {
    datos.estado = 'PROGRAMADO';
    const raiz = await montar();
    expect(todo(raiz)).toContain(
      'Tu contrato empieza el 1 de enero de 2027 | Todavía no hay cobros',
    );
    expect(mockGet.mock.calls.map(([u]) => u)).toEqual(['/inquilino/contratos']);
    expect(meses(raiz)).toHaveLength(0);
  });

  it('si fallan los recibos se puede reintentar sin perder el mes', async () => {
    datos.recibos = new ErrorSinConexion();
    const raiz = await abrir(await montar(), '2026-06');
    expect(todo(raiz)).toContain('Arriendo | $1.300.000 | Pagado');
    expect(todo(raiz)).toContain('No pudimos traer el recibo de este mes');
    datos.recibos = [enLista('p-jun', '2026-06', 'R-000061')];
    await pulsar(raiz, 'Probar otra vez');
    expect(todo(raiz)).not.toContain('No pudimos traer');
  });

  it('todo lo tocable mide al menos 48 dp', async () => {
    const pagos = await montar();
    const delMes = await abrir(pagos, '2026-09');
    const tocables = [pagos, delMes].flatMap((raiz) =>
      raiz.root.findAll(
        (n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && n.props.style,
      ),
    );
    expect(tocables.length).toBeGreaterThan(0);
    for (const nodo of tocables) {
      const crudo =
        typeof nodo.props.style === 'function'
          ? nodo.props.style({ pressed: false })
          : nodo.props.style;
      const estilo = StyleSheet.flatten(crudo) ?? {};
      const alto = estilo.minHeight ?? estilo.height;
      const margen = 2 * Number(nodo.props.hitSlop ?? 0);
      if (alto !== undefined) expect(Number(alto) + margen).toBeGreaterThanOrEqual(48);
    }
  });
});

describe('Lo que has enviado (pantallas 73 y 75)', () => {
  it('cada comprobante con su respuesta; los reemplazados quedan plegados', async () => {
    datos.pagos = [
      pago('p-ago', '2026-08', 'RECHAZADO', { motivo_rechazo: 'PAGO_NO_VISIBLE' }),
      pago('p-ago2', '2026-08', 'PENDIENTE', { creado_en: '2026-08-09T15:00:00.000Z' }),
      pago('p-jul0', '2026-07', 'REEMPLAZADO'),
      pago('p-jul', '2026-07', 'APROBADO'),
    ];
    mockParams = { contratoId: 'c1' };
    const raiz = await montar(<Enviados />);
    const t = todo(raiz);
    expect(t).toContain('Agosto, primer envío');
    expect(t).toContain('No lo aprobaron. No se ve el pago');
    expect(t).toContain('Por revisar');
    expect(t).toContain('Aprobado');
    expect(t).not.toContain('Enviaste otro después');
    await pulsar(raiz, 'Agosto');
    expect(mockPush).toHaveBeenLastCalledWith(verPago('p-ago2'));
  });

  it('rechazado: el motivo y el mensaje, mirar el banco y enviar otro del mismo mes', async () => {
    mockParams = { id: 'p-ago', contratoId: 'c1' };
    const raiz = await montar(<Enviado />);
    const t = todo(raiz);
    expect(t).toContain('No aprobaron tu pago de agosto');
    expect(t).toContain('Marta dice');
    expect(t).toContain('No se ve el pago');
    expect(t).toContain('No aparece en mi banco');
    expect(t).toContain('Confirma que la plata sí salió de tu cuenta.');
    await pulsar(raiz, 'Enviar otro comprobante');
    expect(mockPush).toHaveBeenLastCalledWith(enviarA('2026-08'));
  });

  it('por revisar: se puede reemplazar mientras no respondan', async () => {
    mockParams = { id: 'p-sep', contratoId: 'c1' };
    const raiz = await montar(<Enviado />);
    expect(todo(raiz)).toContain('Marta está revisando tu pago de septiembre');
    await pulsar(raiz, 'Reemplazar comprobante');
    expect(mockPush).toHaveBeenLastCalledWith(enviarA('2026-09'));
  });

  it('un pago que no está en la lista: lo dice, sin ofrecer nada', async () => {
    mockParams = { id: 'otro', contratoId: 'c1' };
    const raiz = await montar(<Enviado />);
    expect(todo(raiz)).toContain('No encontramos este comprobante');
  });
});

describe('El recibo (pantalla 76)', () => {
  it('número, monto y mes; al descargar vuelve a pedirlo y usa la URL nueva', async () => {
    mockParams = { id: 'c1', pagoId: 'p-jun' };
    const raiz = await montar(<ReciboInquilino />);
    const t = todo(raiz);
    expect(t).toContain('Recibo de junio');
    expect(t).toContain('R-000061');
    expect(t).toContain('$1.300.000');
    expect(t).toContain('Arriendo de junio de 2026');
    expect(t).toContain('Marta Ríos');
    expect(t).toContain('Es una constancia de RentCheck, no una factura.');
    expect(t).not.toContain('FRESCO');
    await pulsar(raiz, 'Descargar o enviar');
    expect(llamadasA('/inquilino/contratos/c1/pagos/p-jun/recibo')).toBe(2);
    expect(mockDescargar.mock.calls[0][0]).toContain('FRESCO');
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/recibo-R-000061.pdf');
    expect(mockCompartir).toHaveBeenCalled();
  });

  it('de un abono dice que es una parte del arriendo', async () => {
    mockParams = { id: 'c1', pagoId: 'p-jul' };
    const raiz = await montar(<ReciboInquilino />);
    expect(todo(raiz)).toContain('Parte del arriendo de julio de 2026');
  });
});

describe('enlaces viejos', () => {
  it('el estado de cuenta de su contrato lleva a Mis pagos', async () => {
    mockParams = { id: 'c1' };
    await montar(<EstadoCuentaViejo />);
    expect(mockRedirigir).toHaveBeenLastCalledWith('/pagos');
  });

  it('mis recibos lleva a Mis pagos y, con un pago, directo a su recibo', async () => {
    mockParams = { id: 'c1' };
    await montar(<RecibosViejo />);
    expect(mockRedirigir).toHaveBeenLastCalledWith('/pagos');
    mockParams = { id: 'c1', pagoId: 'p-jun' };
    await montar(<RecibosViejo />);
    expect(mockRedirigir).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/recibo',
      params: { id: 'c1', pagoId: 'p-jun' },
    });
  });

  it('de un contrato que no es suyo no redirige: nunca se ven los pagos de otro', async () => {
    mockParams = { id: 'ajeno' };
    const raiz = await montar(<EstadoCuentaViejo />);
    expect(mockRedirigir).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('No encontramos este contrato');
  });
});
