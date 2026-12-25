// Los pagos de una persona (v6, pantalla 40; antes «Cuaderno de pagos»): cada mes del contrato es una ventana. Tocarla
// dice cómo va y abre su recibo (PAGADO), su comprobante (EN_REVISION), lo que falta (PARCIAL) o la fecha límite. Los
// recibos y los pagos se piden solo cuando el mes elegido los necesita, ya filtrados por contrato (G-13).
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
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../componentes/v6/usePreferenciaMovimiento', () => ({
  usePreferenciaMovimiento: () => true,
}));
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

/** Una fila de GET /contratos/:id/recibos. */
const aprobado = (id: string, mes: string, monto = 100_000_000) => ({
  pago_id: id,
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  monto_centavos: monto,
  recibo: null,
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
  datos.aprobados = [aprobado('otro-mes', '10'), aprobado('pa-nov', '11')];
  datos.pendientes = [
    pagoDe('otro-contrato-rev', '12', 'PENDIENTE', { contrato_id: 'c2' }),
    pagoDe('pp-dic', '12', 'PENDIENTE'),
  ];
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos/c1') return datos.detalle;
    if (ruta === '/contratos/c1/estado-cuenta') return datos.cuenta;
    if (ruta === '/contratos/c1/recibos') return datos.aprobados;
    if (ruta === '/pagos?contratoId=c1&estado=PENDIENTE') return datos.pendientes;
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
/** «octubre: Pagó», con el mes elegido entre corchetes. */
const ventanas = (raiz: Raiz) =>
  raiz.root
    .findAll(
      (n) => typeof n.type === 'string' && /^mes-\d{4}-\d{2}/.test(String(n.props.testID ?? '')),
    )
    .map((n) =>
      n.props.accessibilityState?.selected
        ? `[${n.props.accessibilityLabel}]`
        : (n.props.accessibilityLabel as string),
    );
const abrir = async (raiz: Raiz, etiqueta: string) => {
  const mes = raiz.root.find(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  );
  await act(async () => mes.props.onPress());
  await esperar();
};
/** Los textos de lo que se ve al tocar un mes. */
const detalleDelMes = (raiz: Raiz) =>
  porTestID(raiz, 'detalle-mes')[0]
    .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

describe('pagos de una persona: el edificio de sus meses', () => {
  it('de quién, de qué unidad, y una ventana por mes con su estado en palabras, en orden', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Pagos de Camilo', 'Apto 302. Toca un mes']),
    );
    expect(ventanas(raiz)).toEqual([
      'octubre: Pagó',
      'noviembre: Pagó',
      '[diciembre: Por revisar]',
    ]);
  });

  it('el arriendo con su día de pago y las fechas del contrato', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['$1.000.000, el día 5 de cada mes', '1 oct. 2025 a 30 sep. 2027']),
    );
  });

  it('al día: no hay aviso de deuda ni «Cobrar»', async () => {
    const { raiz } = await montar();
    expect(porTestID(raiz, 'aviso-deuda')).toHaveLength(0);
    expect(hayBoton(raiz, 'Cobrar')).toBe(false);
  });

  it('si debe: qué meses, cuánto suman (con los abonos descontados) y «Cobrar» a esa persona', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [
        periodo('10', 'PARCIAL', 40_000_000),
        periodo('11', 'VENCIDO'),
        periodo('12', 'PENDIENTE'),
      ],
    };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Debe octubre y noviembre', 'Son $1.600.000 en total.']),
    );
    await act(async () => botonDe(raiz, 'Cobrar').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/cobrar', params: { contratoId: 'c1' } });
  });

  it('con más de 12 meses muestra los últimos 12 y «Ver meses anteriores» trae el resto, con su año', async () => {
    const mesDe = (i: number) => {
      const dia = `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
      return {
        ...periodo('01', 'PAGADO'),
        periodo: `${dia}-01T00:00:00.000Z`,
        fechaLimite: `${dia}-05T00:00:00.000Z`,
      };
    };
    datos.cuenta = { estadoPago: 'al_dia', periodos: Array.from({ length: 14 }, (_, i) => mesDe(i)) };
    const { raiz } = await montar();
    expect(ventanas(raiz)).toHaveLength(12);
    expect(ventanas(raiz)[0]).toBe('marzo: Pagó');
    await act(async () => botonDe(raiz, 'Ver meses anteriores').props.onPress());
    expect(ventanas(raiz)).toHaveLength(14);
    expect(ventanas(raiz)[0]).toBe('enero 2025: Pagó');
    expect(hayBoton(raiz, 'Ver meses anteriores')).toBe(false);
  });

  it('el botón de atrás vuelve', async () => {
    const { raiz } = await montar();
    await act(async () => botonDe(raiz, 'Volver').props.onPress());
    expect(mockBack).toHaveBeenCalled();
  });

  it('el detalle del contrato falla: igual se ven los meses con el estado de cuenta', async () => {
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/contratos/c1')
        throw new ErrorApi({ status: 500, codigo: 'X', mensaje: 'x' });
      if (ruta === '/contratos/c1/estado-cuenta') return datos.cuenta;
      if (ruta === '/pagos?contratoId=c1&estado=PENDIENTE') return datos.pendientes;
      throw new Error(`GET inesperado ${ruta}`);
    });
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Pagos del contrato');
    expect(ventanas(raiz)).toHaveLength(3);
  });
});

describe('pagos de una persona: al tocar un mes', () => {
  it('no pide recibos hasta que se abre un mes pagado', async () => {
    const { raiz } = await montar();
    expect(mockGet.mock.calls.some(([u]) => /recibo/.test(String(u)))).toBe(false);
    await abrir(raiz, 'noviembre: Pagó');
    expect(llamadasA('/contratos/c1/recibos')).toBe(1);
  });

  it('PAGADO: el valor y «Ver el recibo», que abre el del pago de ese mes', async () => {
    const { raiz } = await montar();
    await abrir(raiz, 'noviembre: Pagó');
    expect(detalleDelMes(raiz)).toEqual(
      expect.arrayContaining(['Noviembre está pagado', '$1.000.000']),
    );
    expect(porTestID(raiz, 'ver-recibo')).toHaveLength(1);
    await act(async () => botonDe(raiz, 'Ver el recibo').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pago/[id]/recibo',
      params: { id: 'pa-nov' },
    });
  });

  it('PAGADO en partes: un recibo por cada abono', async () => {
    datos.aprobados = [
      aprobado('ab-1', '11', 60_000_000),
      aprobado('ab-2', '11', 40_000_000),
      aprobado('otro-mes', '10'),
    ];
    const { raiz } = await montar();
    await abrir(raiz, 'noviembre: Pagó');
    expect(porTestID(raiz, 'ver-recibo')).toHaveLength(2);
    await act(async () => botonDe(raiz, 'Ver el recibo de $400.000').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/pago/[id]/recibo',
      params: { id: 'ab-2' },
    });
  });

  it('PAGADO sin pago aprobado en la lista: lo dice, sin inventar un recibo', async () => {
    datos.aprobados = [];
    const { raiz } = await montar();
    await abrir(raiz, 'noviembre: Pagó');
    expect(todo(raiz)).toContain('No encontramos el pago aprobado de este mes.');
    expect(porTestID(raiz, 'ver-recibo')).toHaveLength(0);
  });

  it('PARCIAL: lo que falta y lo aprobado de lo que vale el mes', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('10', 'PARCIAL', 50_000_000), periodo('11', 'PENDIENTE')],
    };
    const { raiz } = await montar();
    await abrir(raiz, ventanas(raiz)[0].replace(/[[\]]/g, ''));
    expect(detalleDelMes(raiz)).toEqual([
      'De octubre faltan',
      '$500.000',
      'Ya aprobaste $500.000 de $1.000.000.',
      'Fecha límite: 5 de octubre de 2026',
      'Ya me pagó',
      'Lo anotas y sale el recibo',
      'Ver el recibo',
    ]);
  });

  it('EN_REVISION: «Revisar el pago» abre el de ese contrato y mes', async () => {
    const { raiz } = await montar();
    expect(detalleDelMes(raiz)).toContain('Diciembre está por revisar');
    await act(async () => botonDe(raiz, 'Revisar el pago').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'pp-dic' } });
  });

  it('VENCIDO y PENDIENTE: el valor y la fecha límite', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('10', 'VENCIDO'), periodo('11', 'PENDIENTE')],
    };
    const { raiz } = await montar();
    const [octubre, noviembre] = ventanas(raiz).map((e) => e.replace(/[[\]]/g, ''));
    await abrir(raiz, octubre);
    expect(detalleDelMes(raiz)).toEqual([
      'Debe octubre',
      '$1.000.000',
      'Fecha límite: 5 de octubre de 2026',
      'Ya me pagó',
      'Lo anotas y sale el recibo',
    ]);
    await abrir(raiz, noviembre);
    expect(detalleDelMes(raiz)).toEqual([
      'Noviembre aún no se ha pagado',
      '$1.000.000',
      'Fecha límite: 5 de noviembre de 2026',
      'Ya me pagó',
      'Lo anotas y sale el recibo',
    ]);
  });

  it('un solo mes elegido a la vez', async () => {
    const { raiz } = await montar();
    await abrir(raiz, 'noviembre: Pagó');
    expect(ventanas(raiz).filter((v) => v.startsWith('['))).toEqual(['[noviembre: Pagó]']);
    expect(porTestID(raiz, 'detalle-mes')).toHaveLength(1);
    expect(hayBoton(raiz, 'Revisar el pago')).toBe(false);
  });
});

describe('pagos de una persona: estados de borde', () => {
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
    expect(textosDe(raiz)).toContain('Todavía no hay meses por pagar');
  });
});
