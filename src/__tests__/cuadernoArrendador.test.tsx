// Cuaderno de pagos del arrendador (RD5-1): foto de la unidad, ceja «Nombre · Unidad», el titular que sale
// del estado de cuenta y una fila por período que se expande en el sitio: recibo en papel (PAGADO), lo
// aprobado y lo que falta (PARCIAL), «Revisar comprobante» (EN_REVISION) o la fecha límite. Los recibos y
// los pagos se piden solo al expandir, ya filtrados por contrato (G-13).
import * as Clipboard from 'expo-clipboard';
import { act } from 'react-test-renderer';

import EstadoCuentaPantalla from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import { ErrorApi } from '../api/cliente';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'c1' }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../componentes/v5/usePreferenciaMovimiento', () => ({
  usePreferenciaMovimiento: () => true,
}));
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));
jest.mock('expo-linking', () => ({ openURL: jest.fn().mockResolvedValue(true) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), patch: jest.fn(), post: jest.fn() },
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const periodo = (
  mes: string,
  estado: string,
  aprobado = estado === 'PAGADO' ? 100_000_000 : 0,
) => ({
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  fechaLimite: `2026-${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});

const detalle = (foto: string | null | undefined = 'https://f.test/u.jpg?token=FOTO1') => ({
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2025-10-01T00:00:00.000Z',
  fecha_fin: '2027-09-30T00:00:00.000Z',
  canon_centavos: 100_000_000,
  dia_pago: 5,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO', foto_principal_url: foto },
});

const pagoDe = (
  id: string,
  mes: string,
  estado: string,
  extra: Record<string, unknown> = {},
) => ({
  id,
  contrato_id: 'c1',
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  estado,
  monto_centavos: 100_000_000,
  contrato: { inquilino: { nombre: 'Camilo Pardo' }, unidad: { nombre: 'Apto 302' } },
  ...extra,
});

const RECIBO = {
  numero: 46,
  etiqueta: 'R-000046',
  emitido_en: '2026-11-05T16:00:00.000Z',
  url_firmada: 'https://b.test/s/r.pdf?token=R1',
  hash_sha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  url_verificacion: 'https://b.test/verificar/recibo/ABC',
};

/** Una fila de GET /contratos/:id/recibos; sin etiqueta, el recibo no se ha emitido. */
const aprobado = (id: string, mes: string, etiqueta: string | null) => ({
  pago_id: id,
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  monto_centavos: 100_000_000,
  recibo: etiqueta && {
    numero: 46,
    etiqueta,
    emitido_en: RECIBO.emitido_en,
    url_firmada: RECIBO.url_firmada,
  },
});

const datos: {
  detalle: unknown;
  cuenta: unknown;
  aprobados: unknown[];
  pendientes: unknown[];
} = { detalle: detalle(), cuenta: {}, aprobados: [], pendientes: [] };

beforeEach(() => {
  for (const m of [mockGet, mockPush, mockBack]) m.mockReset();
  datos.detalle = detalle();
  datos.cuenta = {
    estadoPago: 'al_dia',
    periodos: [
      periodo('10', 'PAGADO'),
      periodo('11', 'PAGADO'),
      periodo('12', 'EN_REVISION'),
    ],
  };
  datos.aprobados = [aprobado('otro-mes', '10', 'R-000045'), aprobado('pa-nov', '11', 'R-000046')];
  datos.pendientes = [
    pagoDe('otro-contrato-rev', '12', 'PENDIENTE', { contrato_id: 'c2' }),
    pagoDe('pp-dic', '12', 'PENDIENTE'),
  ];
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos/c1') return datos.detalle;
    if (ruta === '/contratos/c1/estado-cuenta') return datos.cuenta;
    if (ruta === '/contratos/c1/recibos') return datos.aprobados;
    if (ruta === '/pagos?contratoId=c1&estado=PENDIENTE') return datos.pendientes;
    if (/^\/pagos\/[\w-]+\/recibo$/.test(ruta)) return RECIBO;
    throw new Error(`GET inesperado ${ruta}`);
  });
});

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const montar = async () => {
  const r = await renderizarPantalla(<EstadoCuentaPantalla />, sesion);
  await esperar();
  return r;
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
const porTestID = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const pulsables = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => n.props.testID === id && typeof n.props.onPress === 'function', {
    deep: false,
  });
const abrir = async (raiz: Raiz, etiquetaParcial: string) => {
  const fila = raiz.root.find(
    (n) =>
      typeof n.props.accessibilityLabel === 'string' &&
      n.props.accessibilityLabel.startsWith(etiquetaParcial) &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => fila.props.onPress());
  await esperar();
};
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

describe('Cuaderno de pagos: cabecera', () => {
  it('foto de la unidad, ceja «Nombre · Unidad», titular, canon y día de pago y fechas del contrato', async () => {
    const { raiz } = await montar();
    const fotos = raiz.root.findAll((n) => n.props.source?.uri?.includes('FOTO1'));
    expect(fotos.length).toBeGreaterThan(0);
    const t = textosDe(raiz);
    expect(t).toContain('Camilo Pardo · Apto 302');
    expect(t).toContain('Diciembre en revisión');
    expect(t.join(' | ')).toContain('Paga');
    expect(t).toContain('$ 1.000.000');
    expect(t.join(' | ')).toContain('el día 5 de cada mes');
    expect(t).toContain('Contrato 1 oct. 2025 → 30 sep. 2027');
    expect(t).toContain('Cuaderno de pagos');
  });

  it('sin foto en el detalle: el respaldo de ventanas apagadas (sin inventar una foto)', async () => {
    datos.detalle = detalle(null);
    const { raiz } = await montar();
    expect(porTestID(raiz, 'franja-foto-respaldo')).toHaveLength(1);
  });

  it('titular «Al día hasta noviembre» y «Debe 2 meses» según el estado de cuenta', async () => {
    datos.cuenta = {
      estadoPago: 'al_dia',
      periodos: [periodo('10', 'PAGADO'), periodo('11', 'PAGADO'), periodo('12', 'PENDIENTE')],
    };
    expect(textosDe((await montar()).raiz)).toContain('Al día hasta noviembre');
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('10', 'VENCIDO'), periodo('11', 'VENCIDO'), periodo('12', 'PENDIENTE')],
    };
    expect(textosDe((await montar()).raiz)).toContain('Debe 2 meses');
  });

  it('el botón de atrás vuelve', async () => {
    const { raiz } = await montar();
    await act(async () => pulsables(raiz, 'franja-foto-atras')[0].props.onPress());
    expect(mockBack).toHaveBeenCalled();
  });

  it('el detalle del contrato falla: igual se ve el cuaderno con el estado de cuenta', async () => {
    datos.detalle = new ErrorApi({ status: 500, codigo: 'X', mensaje: 'x' });
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/contratos/c1') throw datos.detalle;
      if (ruta === '/contratos/c1/estado-cuenta') return datos.cuenta;
      throw new Error(`GET inesperado ${ruta}`);
    });
    const { raiz } = await montar();
    expect(todo(raiz)).toContain('Cuaderno de pagos');
    expect(todo(raiz)).toContain('Diciembre de 2026');
  });
});

describe('Cuaderno de pagos: filas del más reciente al más antiguo', () => {
  it('cada fila con su ventana, el mes y el estado en palabras; empiezan colapsadas y no piden recibos ni pagos', async () => {
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t.indexOf('Diciembre de 2026')).toBeLessThan(t.indexOf('Noviembre de 2026'));
    expect(t.indexOf('Noviembre de 2026')).toBeLessThan(t.indexOf('Octubre de 2026'));
    expect(t).toEqual(expect.arrayContaining(['En revisión', 'Pagado']));
    expect(mockGet.mock.calls.some(([u]) => /^\/pagos/.test(String(u)))).toBe(false);
    expect(mockGet.mock.calls.some(([u]) => /recibo/.test(String(u)))).toBe(false);
  });

  it('PAGADO: al expandir pide una vez los recibos del contrato y pone en papel el del período, sin pedirlo aparte', async () => {
    const { raiz } = await montar();
    await abrir(raiz, 'Noviembre de 2026');
    expect(llamadasA('/contratos/c1/recibos')).toBe(1);
    expect(mockGet.mock.calls.some(([u]) => /^\/pagos/.test(String(u)))).toBe(false);
    expect(todo(raiz)).not.toContain('R-000045');
    expect(todo(raiz)).toContain('Camilo Pardo');
    expect(porTestID(raiz, 'papel').length).toBe(1);
    expect(todo(raiz)).toContain('R-000046');
    expect(textosDe(raiz)).toContain('$ 1.000.000');
    expect(hayBoton(raiz, 'Descargar PDF')).toBe(true);
  });

  it('PAGADO: la huella no viene en la lista; se pide al tocar «Copiar huella»', async () => {
    const { raiz } = await montar();
    await abrir(raiz, 'Noviembre de 2026');
    await act(async () => botonDe(raiz, 'Copiar huella').props.onPress());
    await esperar();
    expect(llamadasA('/pagos/pa-nov/recibo')).toBe(1);
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(RECIBO.hash_sha256);
    expect(todo(raiz)).toContain('Huella copiada');
  });

  it('PAGADO sin recibo emitido: pide solo ese, y el servidor lo emite', async () => {
    datos.aprobados = [aprobado('otro-mes', '10', null), aprobado('pa-nov', '11', null)];
    const { raiz } = await montar();
    await abrir(raiz, 'Noviembre de 2026');
    await esperar();
    expect(mockGet.mock.calls.map(([u]) => u).filter((u) => /recibo$/.test(u))).toEqual([
      '/pagos/pa-nov/recibo',
    ]);
    expect(todo(raiz)).toContain('R-000046');
  });

  it('PAGADO sin pago aprobado en la lista: lo dice, sin inventar un número', async () => {
    datos.aprobados = [];
    const { raiz } = await montar();
    await abrir(raiz, 'Noviembre de 2026');
    expect(todo(raiz)).toContain('No encontramos el pago aprobado de este mes.');
    expect(porTestID(raiz, 'papel')).toHaveLength(0);
  });

  it('PARCIAL: lo aprobado de lo que vale el período y lo que falta', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('10', 'PARCIAL', 50_000_000), periodo('11', 'PENDIENTE')],
    };
    const { raiz } = await montar();
    await abrir(raiz, 'Octubre de 2026');
    const t = todo(raiz);
    expect(t).toContain('Aprobado $ 500.000 de $ 1.000.000');
    expect(t).toContain('Falta $ 500.000');
  });

  it('EN_REVISION: «Revisar comprobante» abre el pago por revisar de ese contrato y período', async () => {
    const { raiz } = await montar();
    await abrir(raiz, 'Diciembre de 2026');
    await act(async () => botonDe(raiz, 'Revisar comprobante').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'pp-dic' } });
  });

  it('VENCIDO y PENDIENTE: la fecha límite', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('10', 'VENCIDO'), periodo('11', 'PENDIENTE')],
    };
    const { raiz } = await montar();
    await abrir(raiz, 'Octubre de 2026');
    expect(todo(raiz)).toContain('Fecha límite: 5 de octubre de 2026');
    await abrir(raiz, 'Noviembre de 2026');
    expect(todo(raiz)).toContain('Fecha límite: 5 de noviembre de 2026');
  });

  it('un solo mes abierto a la vez', async () => {
    const { raiz } = await montar();
    await abrir(raiz, 'Noviembre de 2026');
    await abrir(raiz, 'Diciembre de 2026');
    expect(porTestID(raiz, 'papel')).toHaveLength(0);
    expect(hayBoton(raiz, 'Revisar comprobante')).toBe(true);
  });
});

describe('Cuaderno de pagos: estados de borde', () => {
  it('404: «No encontrado» y Volver', async () => {
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/contratos/c1/estado-cuenta')
        throw new ErrorApi({ status: 404, codigo: 'CONTRATO_NO_ENCONTRADO', mensaje: 'x' });
      return detalle();
    });
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('No encontrado');
    await act(async () => botonDe(raiz, 'Volver').props.onPress());
    expect(mockBack).toHaveBeenCalled();
  });

  it('sin períodos: estado vacío', async () => {
    datos.cuenta = { estadoPago: 'al_dia', periodos: [] };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Este contrato aún no tiene períodos');
  });
});
