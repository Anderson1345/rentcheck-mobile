// «Mis pagos» del inquilino (v5, RD5-8d): encabezado y cifras, el cuaderno con cada caso al expandir,
// contrato programado y cerrado. Reloj fijo: 2 de octubre de 2026.
import { StyleSheet } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import PagosInquilino from '../../../../../app/(inquilino)/(pestanas)/pagos';
import { ContratoSeleccionadoProvider } from '../../../../inquilino/ContratoSeleccionado';
import { crearToken } from '../../../../pruebas/crearToken';
import { renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import type { DatosSesion } from '../../../../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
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
  const valor = url in mapa ? mapa[url] : new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

beforeEach(() => {
  fijarReloj();
  for (const m of [mockGet, mockPush, mockDescargar, mockCompartir]) m.mockReset();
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
    datos_recaudo: null,
    arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: null },
  };
});
afterEach(() => restaurarReloj());

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 15));
  });
const montar = async () => {
  const { raiz } = await renderizarPantalla(
    <ContratoSeleccionadoProvider>
      <PagosInquilino />
    </ContratoSeleccionadoProvider>,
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
        (n.props.accessibilityRole === 'button' &&
          n.findAll((h) => h.props.children === etiqueta).length > 0)),
  );
const pulsar = async (raiz: ReactTestRenderer, etiqueta: string) => {
  await act(async () => controles(raiz, etiqueta)[0].props.onPress());
  await esperar();
};
const filas = (raiz: ReactTestRenderer) =>
  raiz.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      String(n.props.testID ?? '').startsWith('fila-libro-'),
  );
const abrir = async (raiz: ReactTestRenderer, mes: string) => {
  const fila = filas(raiz).find((n) => n.props.testID === `fila-libro-${mes}-01`);
  if (!fila) throw new Error(`No hay fila de ${mes}`);
  await act(async () => fila.props.onPress());
  await esperar();
};
const enviarA = (mes: string) => ({
  pathname: '/reportar-pago',
  params: { contratoId: 'c1', periodo: `${mes}-01` },
});

describe('encabezado de Mis pagos', () => {
  it('ceja, titular, frase y las cifras con datos del servidor', async () => {
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Apto 302 · Calle 45 # 12-30');
    expect(textosDe(raiz)).toContain('Mis pagos');
    expect(t).toContain('Debes 2 meses: julio y agosto. Septiembre está en revisión.');
    expect(t).toContain('2 períodos vencidos · Total pendiente $ 2.200.000');
    // Aprobado en 2026: junio + la parte de julio (diciembre de 2025 no cuenta).
    expect(t).toContain('Aprobado en 2026 | $ 1.700.000');
    expect(t).toContain('Recibos | 2');
    expect(t).toContain('Próximo | 5 oct');
    expect(t).toContain('A tiempo | 8 de 9');
    expect(t).toContain(
      'Reportar aquí no mueve dinero: solo le avisa a tu arrendador que ya pagaste.',
    );
  });

  it('si falta un dato, esa cifra no sale', async () => {
    datos.panel = { contrato_id: 'c1', estado: 'ACTIVO' };
    datos.recibos = new Error('sin recibos');
    datos.cuenta = { estadoPago: 'al_dia', periodos: [periodo('2025-12', 'PAGADO', 130_000_000)] };
    const raiz = await montar();
    const t = todo(raiz);
    for (const etiqueta of ['Aprobado en', 'Recibos', 'Próximo', 'A tiempo']) {
      expect(t).not.toContain(etiqueta);
    }
  });
});

describe('cuaderno de Mis pagos', () => {
  it('todos los períodos, del más reciente al más antiguo', async () => {
    const raiz = await montar();
    expect(filas(raiz).map((f) => f.props.testID)).toEqual(
      ['2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2025-12'].map(
        (m) => `fila-libro-${m}-01`,
      ),
    );
  });

  it('PAGADO: recibo en papel con número, monto, mes, sello y descarga que vuelve a pedirlo', async () => {
    const raiz = await montar();
    await abrir(raiz, '2026-06');
    const t = todo(raiz);
    expect(t).toContain('Recibo N.º R-000061');
    expect(t).toContain('Arriendo de junio de 2026');
    expect(textosDe(raiz)).toContain('PAGADO');
    expect(t).toContain('Constancia de RentCheck; no es factura.');
    expect(controles(raiz, 'Enviar comprobante')).toHaveLength(0);
    await pulsar(raiz, 'Descargar PDF');
    expect(llamadasA('/inquilino/contratos/c1/pagos/p-jun/recibo')).toBe(1);
    expect(mockDescargar.mock.calls[0][1]).toBe('file:///cache/recibo-R-000061.pdf');
  });

  it('PAGADO sin recibo en la lista: el papel sin número y sin descarga', async () => {
    const raiz = await montar();
    await abrir(raiz, '2025-12');
    const t = todo(raiz);
    expect(t).toContain('Arriendo de diciembre de 2025');
    expect(t).toContain('$ 9.900.000');
    expect(t).not.toContain('Recibo N.º');
    expect(controles(raiz, 'Descargar PDF')).toHaveLength(0);
  });

  it('PARCIAL: lo aprobado, lo que falta, su recibo y «Enviar comprobante» con su período', async () => {
    const raiz = await montar();
    await abrir(raiz, '2026-07');
    const t = todo(raiz);
    expect(t).toContain('Aprobado: $ 400.000 de $ 1.300.000');
    expect(t).toContain('Falta: $ 900.000');
    expect(t).toContain('Recibo N.º R-000070');
    expect(textosDe(raiz)).toContain('ABONO');
    expect(textosDe(raiz)).not.toContain('PAGADO');
    await pulsar(raiz, 'Enviar comprobante');
    expect(mockPush).toHaveBeenCalledWith(enviarA('2026-07'));
  });

  it('VENCIDO con el último pago rechazado: primero el motivo y el mensaje, luego la fecha y enviar', async () => {
    const raiz = await montar();
    await abrir(raiz, '2026-08');
    const t = todo(raiz);
    expect(t).toContain('Motivo de Marta');
    expect(t).toContain('No se ve el pago');
    expect(t).toContain('“No aparece en mi banco”');
    expect(t.indexOf('No se ve el pago')).toBeLessThan(t.indexOf('Fecha límite'));
    expect(t).toContain('Fecha límite: miércoles 5 de agosto');
    expect(t).toContain('REF-2026-08');
    await pulsar(raiz, 'Enviar comprobante');
    expect(mockPush).toHaveBeenCalledWith(enviarA('2026-08'));
  });

  it('VENCIDO o PENDIENTE sin rechazo: la fecha límite y enviar, sin motivo', async () => {
    const raiz = await montar();
    await abrir(raiz, '2026-10');
    const t = todo(raiz);
    expect(t).toContain('Fecha límite: lunes 5 de octubre');
    expect(t).not.toContain('Motivo de');
    await pulsar(raiz, 'Enviar comprobante');
    expect(mockPush).toHaveBeenCalledWith(enviarA('2026-10'));
  });

  it('EN_REVISION: cuándo lo envió, por cuánto, «Ver lo que envié» y «Reemplazar comprobante»', async () => {
    const raiz = await montar();
    await abrir(raiz, '2026-09');
    // El monto va aparte, en cifra: la frase se parte en dos textos.
    expect(todo(raiz)).toContain('Lo enviaste el 2 de septiembre por . Marta todavía no lo revisa.');
    expect(textosDe(raiz)).toContain('$ 1.300.000');
    expect(todo(raiz)).not.toContain('REF-2026-09');
    const antes = llamadasA('/pagos/mios?contratoId=c1');
    await pulsar(raiz, 'Ver lo que envié');
    // El visor vuelve a pedir los pagos para usar una URL nueva.
    expect(llamadasA('/pagos/mios?contratoId=c1')).toBeGreaterThan(antes);
    await pulsar(raiz, 'Reemplazar comprobante');
    expect(mockPush).toHaveBeenCalledWith(enviarA('2026-09'));
  });

  it('contrato cerrado: solo lectura, con «Enviar comprobante» solo en los meses vencidos', async () => {
    datos.estado = 'VENCIDO';
    datos.panel = {
      contratoFinalizado: true,
      estado: 'VENCIDO',
      periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 220_000_000, periodos: [] },
    };
    const raiz = await montar();
    await abrir(raiz, '2026-08');
    expect(controles(raiz, 'Enviar comprobante').length).toBeGreaterThan(0);
    for (const mes of ['2026-10', '2026-09', '2026-06']) {
      await abrir(raiz, mes);
      expect(controles(raiz, 'Enviar comprobante')).toHaveLength(0);
      expect(controles(raiz, 'Reemplazar comprobante')).toHaveLength(0);
    }
  });

  it('contrato PROGRAMADO: cuándo empieza, sin cobros y sin pedir nada del contrato', async () => {
    datos.estado = 'PROGRAMADO';
    const raiz = await montar();
    expect(todo(raiz)).toContain(
      'Tu contrato empieza el 1 de enero de 2027. Todavía no hay cobros.',
    );
    expect(mockGet.mock.calls.map(([u]) => u)).toEqual(['/inquilino/contratos']);
    expect(filas(raiz)).toHaveLength(0);
  });

  it('todo lo tocable mide al menos 48 dp', async () => {
    const raiz = await montar();
    await abrir(raiz, '2026-09');
    await pulsar(raiz, 'Lo que he enviado');
    const tocables = raiz.root.findAll(
      (n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && n.props.style,
    );
    expect(tocables.length).toBeGreaterThan(0);
    for (const nodo of tocables) {
      const crudo =
        typeof nodo.props.style === 'function' ? nodo.props.style({ pressed: false }) : nodo.props.style;
      const estilo = StyleSheet.flatten(crudo) ?? {};
      const alto = estilo.minHeight ?? estilo.height;
      // El área táctil cuenta el hitSlop (la cabecera compartida mide 44 más 6 por lado).
      const margen = 2 * Number(nodo.props.hitSlop ?? 0);
      if (alto !== undefined) expect(Number(alto) + margen).toBeGreaterThanOrEqual(48);
    }
  });
});
