// Los pagos de una persona (antes «Cuaderno de pagos»): cada mes del contrato es una ventana y tocarla abre ese mes,
// que dice cómo va y abre su recibo (PAGADO), su comprobante (EN_REVISION), lo que falta (PARCIAL) o la fecha límite.
// Los recibos y los pagos se piden solo cuando ese mes los necesita, ya filtrados por contrato (G-13).
import { act } from 'react-test-renderer';

import EstadoCuentaPantalla from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import UnMes from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import { ErrorApi } from '../api/cliente';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = { id: 'c1' };

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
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

afterEach(() => restaurarReloj());

beforeEach(() => {
  fijarReloj();
  mockParams = { id: 'c1' };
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
    if (ruta === '/pagos?contratoId=c1&estado=APROBADO') return [];
    // Los servicios del mes tienen sus propias pruebas (ea1cMes): aquí, un servidor que no los tiene.
    if (/al-dia\?mes=|\/cierre$/.test(ruta))
      throw new ErrorApi({ status: 404, codigo: null, mensaje: 'Cannot GET' });
    throw new Error(`GET inesperado ${ruta}`);
  });
});

const esperar = (ms = 10) =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, ms));
  });
const montar = async () => {
  const r = await renderizarPantalla(<EstadoCuentaPantalla />, sesion);
  await esperar();
  return r;
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
const porTestID = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
/** «octubre: Pagó». */
const ventanas = (raiz: Raiz) =>
  raiz.root
    .findAll(
      (n) => typeof n.type === 'string' && /^mes-\d{4}-\d{2}/.test(String(n.props.testID ?? '')),
    )
    .map((n) => n.props.accessibilityLabel as string);
/** Toca la ventana de un mes («11») y devuelve la pantalla de ese mes. */
const abrir = async (raiz: Raiz, mes: string) => {
  const ventana = raiz.root.find(
    (n) => n.props.testID === `mes-2026-${mes}` && typeof n.props.onPress === 'function',
  );
  await act(async () => ventana.props.onPress());
  const destino = {
    pathname: '/contrato/[id]/mes/[periodo]',
    params: { id: 'c1', periodo: `2026-${mes}` },
  };
  expect(mockPush).toHaveBeenLastCalledWith(destino);
  mockParams = destino.params;
  const { raiz: delMes } = await renderizarPantalla(<UnMes />, sesion);
  // El contrato, sus cuentas y sus pagos se piden uno después de otro.
  await esperar(60);
  return delMes;
};
/** Cómo va el arriendo de ese mes, como se oye. */
const arriendo = (raiz: Raiz) =>
  porTestID(raiz, 'puerta-ARRIENDO')[0].props.accessibilityLabel as string;
const tocar = (raiz: Raiz, testID: string) =>
  act(async () =>
    raiz.root
      .findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0]
      .props.onPress(),
  );
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

describe('pagos de una persona: el edificio de sus meses', () => {
  it('de quién, y una ventana por mes con su estado en palabras, en orden', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Pagos de Camilo', 'Toca un mes para ver su recibo']),
    );
    expect(ventanas(raiz)).toEqual(['octubre: Pagó', 'noviembre: Pagó', 'diciembre: Por revisar']);
  });

  it('al día: ni «Debe» ni «Cobrar»; si envió un pago se revisa, y si no, se puede anotar uno', async () => {
    let { raiz } = await montar();
    expect(todo(raiz)).not.toContain('Debe octubre');
    expect(hayBoton(raiz, 'Cobrar')).toBe(false);
    // El de otro contrato no cuenta.
    await act(async () => botonDe(raiz, 'Revisar el pago').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'pp-dic' } });
    datos.pendientes = [];
    ({ raiz } = await montar());
    await act(async () => botonDe(raiz, 'Anotar un pago').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/me-pago', params: { contratoId: 'c1' } });
  });

  it('si debe: qué meses, sin cifras, «Cobrar» a esa persona y «Ya me pagó»', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [
        periodo('10', 'PARCIAL', 40_000_000),
        periodo('11', 'VENCIDO'),
        periodo('12', 'PENDIENTE'),
      ],
    };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Debe octubre y noviembre');
    expect(todo(raiz)).not.toContain('$');
    await act(async () => botonDe(raiz, 'Cobrar').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    await act(async () => botonDe(raiz, 'Ya me pagó').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/me-pago', params: { contratoId: 'c1' } });
    // El pago que envió sigue ahí, aunque deba.
    await tocar(raiz, 'pago-por-revisar');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'pp-dic' } });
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
    await abrir(raiz, '11');
    expect(llamadasA('/contratos/c1/recibos')).toBe(1);
  });

  it('PAGADO: el valor, y tocarlo abre el recibo del pago de ese mes', async () => {
    const { raiz } = await montar();
    const mes = await abrir(raiz, '11');
    expect(arriendo(mes)).toBe('Arriendo, $1.000.000, Pagado');
    await tocar(mes, 'puerta-ARRIENDO');
    expect(mockPush).toHaveBeenLastCalledWith({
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
    const mes = await abrir(raiz, '11');
    expect(hayBoton(mes, 'Ver el recibo de $600.000')).toBe(true);
    await act(async () => botonDe(mes, 'Ver el recibo de $400.000').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/pago/[id]/recibo',
      params: { id: 'ab-2' },
    });
  });

  it('PAGADO sin recibo en la lista: lo dice, sin inventar uno', async () => {
    datos.aprobados = [];
    const { raiz } = await montar();
    const mes = await abrir(raiz, '11');
    expect(todo(mes)).toContain('Todavía no encontramos el recibo de este mes.');
    expect(todo(mes)).not.toContain('Ver el recibo');
  });

  it('PARCIAL: lo que va, lo que falta y el recibo del abono; se cobra o se anota', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('10', 'PARCIAL', 50_000_000), periodo('11', 'PENDIENTE')],
    };
    datos.pendientes = [];
    const { raiz } = await montar();
    const mes = await abrir(raiz, '10');
    expect(arriendo(mes)).toBe('Arriendo, $1.000.000, Van $500.000. Faltan $500.000');
    await act(async () => botonDe(mes, 'Cobrar').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    await act(async () => botonDe(mes, 'Ya me pagó').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/me-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
    await tocar(mes, 'puerta-ARRIENDO');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/pago/[id]/recibo',
      params: { id: 'otro-mes' },
    });
  });

  it('EN_REVISION: «Revisar el pago» abre el de ese contrato y mes', async () => {
    const { raiz } = await montar();
    const mes = await abrir(raiz, '12');
    expect(arriendo(mes)).toBe('Arriendo, $1.000.000, Por revisar');
    await act(async () => botonDe(mes, 'Revisar el pago').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/pago/[id]', params: { id: 'pp-dic' } });
  });

  it('VENCIDO y PENDIENTE: el valor y la fecha límite; lo que no se ha vencido no se cobra', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('09', 'VENCIDO'), periodo('11', 'PENDIENTE')],
    };
    const { raiz } = await montar();
    const debe = await abrir(raiz, '09');
    expect(arriendo(debe)).toBe('Arriendo, $1.000.000, Falta. Era hasta el 5 de septiembre');
    expect(hayBoton(debe, 'Cobrar')).toBe(true);
    const falta = await abrir(raiz, '11');
    expect(arriendo(falta)).toBe('Arriendo, $1.000.000, Hasta el 5 de noviembre');
    expect(hayBoton(falta, 'Cobrar')).toBe(false);
    expect(hayBoton(falta, 'Ya me pagó')).toBe(true);
  });
});

describe('pagos de una persona: estados de borde', () => {
  it('404: «No encontrado» y Volver', async () => {
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/contratos/c1/estado-cuenta')
        throw new ErrorApi({ status: 404, codigo: 'CONTRATO_NO_ENCONTRADO', mensaje: 'x' });
      return ruta === '/contratos/c1' ? detalle() : [];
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
