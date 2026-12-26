// Inicio del inquilino v6 (pantallas 68 y 69): qué dice en cada uno de los seis casos, la regla 11 sobre la llave y
// «Cómo pagar», que se abre desde aquí. Reloj fijo: hoy es el 2 de octubre de 2026.
import type { ReactElement } from 'react';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import MiPanel from '../../../../../app/(inquilino)/(pestanas)/mi-panel';
import ComoPagar from '../../../../../app/(inquilino)/como-pagar';
import type { PeriodoCuenta } from '../../../../api/contratos';
import { ContratoSeleccionadoProvider } from '../../../../inquilino/ContratoSeleccionado';
import { crearToken } from '../../../../pruebas/crearToken';
import { hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import type { DatosSesion } from '../../../../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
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
  mockParams = {};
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
const montar = async (pantalla: ReactElement = <MiPanel />) => {
  const { raiz } = await renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
  await esperar();
  return raiz;
};
const todo = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const tocable = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === etiqueta ||
        n.findAll((h) => h.props.children === etiqueta).length > 0),
  )[0];
const pulsar = async (raiz: ReactTestRenderer, etiqueta: string) => {
  await act(async () => tocable(raiz, etiqueta).props.onPress());
  await esperar();
};
const comoPagar = (mes: string) => {
  mockParams = { contratoId: 'c1', periodo: `${mes}-01` };
  return montar(<ComoPagar />);
};
const hay = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID).length > 0;
describe('Inicio del inquilino: los seis casos', () => {
  it('en revisión: el mes y cuánto, y «Ver lo que enviaste»; sin llave ni «Pagar»', async () => {
    programar(
      [periodo('2026-09', 'EN_REVISION'), periodo('2026-10', 'PENDIENTE')],
      [pago('p1', '2026-09', 'PENDIENTE')],
    );
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Marta está revisando tu pago');
    expect(t).toContain('Septiembre, $1.500.000. Te avisamos cuando responda.');
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    expect(t).not.toMatch(/\| Pagar /);
    await pulsar(raiz, 'Ver lo que enviaste');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p1', contratoId: 'c1' },
    });
  });

  it('por pagar: cuánto, hasta cuándo y «Pagar», que lleva a cómo pagar ese mes', async () => {
    programar([periodo('2026-09', 'PAGADO', 150_000_000), periodo('2026-10', 'PENDIENTE')]);
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Te toca pagar octubre');
    expect(t).toContain('$1.500.000, hasta el 5 de octubre');
    await pulsar(raiz, 'Pagar');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/como-pagar',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('vencido: el mes más antiguo, desde cuándo y cuánto debe', async () => {
    programar([periodo('2026-09', 'VENCIDO'), periodo('2026-10', 'PENDIENTE')]);
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Debes septiembre');
    expect(t).toContain('$1.500.000. Se pagaba el 5 de septiembre.');
    expect(tocable(raiz, 'Pagar')).toBeTruthy();
  });

  it('varios meses vencidos: cuántos son y cuánto suman, con lo que dice el servidor', async () => {
    programar([periodo('2026-08', 'VENCIDO'), periodo('2026-09', 'VENCIDO')], [], {
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 300_000_000, periodos: [] },
      },
    });
    const t = todo(await montar());
    expect(t).toContain('Debes agosto');
    expect(t).toContain('Debes 2 meses');
    expect(t).toContain('$3.000.000 en total. Empieza por el más viejo.');
  });

  it('pagado: lo dice y «Ver el recibo» abre el de ese pago', async () => {
    programar([periodo('2026-09', 'PAGADO', 150_000_000)], [pago('p9', '2026-09', 'APROBADO')]);
    const raiz = await montar();
    expect(todo(raiz)).toContain('Septiembre ya está pagado');
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    await pulsar(raiz, 'Ver el recibo');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/recibo',
      params: { id: 'c1', pagoId: 'p9' },
    });
  });

  it('parcial: lo que falta según el estado de cuenta y lo que ya le aprobaron', async () => {
    programar([periodo('2026-09', 'PARCIAL', 100_000_000)]);
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Te falta una parte de septiembre');
    expect(t).toContain('$500.000. Marta ya aprobó $1.000.000.');
    expect(tocable(raiz, 'Pagar')).toBeTruthy();
  });

  it('comprobante rechazado sobre un mes vencido: lo dice, sigue vencido y lleva a ver qué pasó', async () => {
    programar(
      [periodo('2026-09', 'VENCIDO')],
      [
        pago('p1', '2026-09', 'RECHAZADO', {
          motivo_rechazo: 'MONTO_NO_COINCIDE',
          mensaje_rechazo: 'Faltan $300.000',
        }),
      ],
    );
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('No aprobaron tu pago de septiembre');
    expect(t).toContain('Septiembre sigue vencido');
    await pulsar(raiz, 'Ver qué pasó');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p1', contratoId: 'c1' },
    });
  });
});

describe('Cómo pagar (pantalla 69)', () => {
  it('los pasos en orden: la llave, los datos de recaudo, la referencia y enviar el comprobante', async () => {
    programar([{ ...periodo('2026-10', 'PENDIENTE'), referencia: 'REF-OCT' }]);
    const raiz = await comoPagar('2026-10');
    const t = todo(raiz);
    expect(t).toContain('Arriendo de octubre');
    expect(t).toContain('Se paga el 5 de octubre');
    expect(t).toContain('@marta.rios');
    expect(t).toContain('Bancolombia ahorros 123-456');
    expect(t.indexOf('1. Transfiere desde tu banco')).toBeLessThan(
      t.indexOf('2. En la descripción escribe'),
    );
    expect(t).toContain('REF-OCT');
    expect(t).toContain('3. Vuelve y envía el comprobante');
    expect(t).toContain('RentCheck no mueve tu plata.');
    for (const boton of [
      'Copiar llave Bre-B',
      'Copiar datos de pago',
      'Copiar referencia de pago',
    ]) {
      expect(tocable(raiz, boton)).toBeTruthy();
    }
    await pulsar(raiz, 'Ya pagué');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('sin referencia los pasos se numeran de corrido', async () => {
    programar([periodo('2026-10', 'PENDIENTE')]);
    const t = todo(await comoPagar('2026-10'));
    expect(t).not.toContain('En la descripción escribe');
    expect(t).toContain('2. Vuelve y envía el comprobante');
  });

  it('sin llave ni datos: dice que le pregunte a su arrendador, sin inventar una cuenta', async () => {
    programar([periodo('2026-10', 'PENDIENTE')], [], {
      '/inquilino/contratos/c1': {
        ...DETALLE,
        datos_recaudo: null,
        arrendador: { ...DETALLE.arrendador, llave_breb: null },
      },
    });
    const raiz = await comoPagar('2026-10');
    expect(todo(raiz)).toContain('Pregúntale a Marta a dónde transferirle.');
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
  });

  it('contrato cerrado sin deuda: no muestra la llave ni pide el detalle', async () => {
    programar([periodo('2026-09', 'PAGADO', 150_000_000)], [], {
      '/inquilino/contratos': [resumen('VENCIDO')],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: true,
        estado: 'VENCIDO',
        periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
      },
    });
    const raiz = await comoPagar('2026-09');
    expect(todo(raiz)).toContain('No tienes nada por pagar');
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    expect(mockGet.mock.calls.map(([u]) => u)).not.toContain('/inquilino/contratos/c1');
  });

  it('un contrato que no es suyo: no se encontró y no se pide nada de él', async () => {
    programar([periodo('2026-10', 'PENDIENTE')]);
    mockParams = { contratoId: 'ajeno' };
    const raiz = await montar(<ComoPagar />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
    expect(mockGet.mock.calls.map(([u]) => u)).toEqual(['/inquilino/contratos']);
  });
});

describe('Inicio del inquilino: la llave (regla 11), las puertas y el contrato', () => {
  const sinLlave = (raiz: ReactTestRenderer) => {
    expect(hay(raiz, 'tarjeta-llave')).toBe(false);
    expect(todo(raiz)).not.toContain('@marta.rios');
    expect(todo(raiz)).not.toContain('Bancolombia');
    expect(todo(raiz)).not.toMatch(/\| Pagar /);
  };

  it('contrato Programado: cuándo empieza, sin llave ni «Pagar»', async () => {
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

  it('tres puertas: los servicios con lo que falta, el contrato y la historia', async () => {
    programar([periodo('2026-10', 'PENDIENTE')], [], {
      '/inquilino/contratos/c1/al-dia': {
        contrato_id: 'c1',
        mes: '2026-10',
        arriendo: { valor_centavos: 150_000_000, pagado_centavos: 0, estado: 'FALTA', vence_el: '2026-10-05', atraso_centavos: 0 },
        servicios: [
          { servicio: 'LUZ', modo: 'PAGA_INQUILINO', valor_centavos: null, vence_el: null, estado: 'FALTA', factura_id: null, archivo_url: null, comprobante_url: null },
          { servicio: 'AGUA', modo: 'PAGA_INQUILINO', valor_centavos: null, vence_el: null, estado: 'PAGADO', factura_id: null, archivo_url: null, comprobante_url: null },
        ],
      },
    });
    const raiz = await montar();
    const puertas = raiz.root
      .findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith('puerta-'))
      .map((n) => n.props.testID);
    expect(puertas).toEqual(['puerta-servicios', 'puerta-contrato', 'puerta-historia']);
    expect(todo(raiz)).toContain('Servicios | Falta la luz');
    const abrir = async (clave: string) =>
      act(async () =>
        raiz.root
          .findAll((n) => n.props.testID === `puerta-${clave}` && typeof n.props.onPress === 'function')[0]
          .props.onPress(),
      );
    await abrir('contrato');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/mi-contrato/[id]', params: { id: 'c1' } });
    await abrir('historia');
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/mi-contrato/[id]/historia', params: { id: 'c1' } });
  });

  it('un servidor que aún no tiene el mes por servicios: sin esa puerta y sin error', async () => {
    programar([periodo('2026-10', 'PENDIENTE')]);
    const raiz = await montar();
    expect(hay(raiz, 'puerta-servicios')).toBe(false);
    expect(hay(raiz, 'puerta-contrato')).toBe(true);
  });

  it('un solo botón en la escena', async () => {
    programar([periodo('2026-10', 'PENDIENTE')]);
    const raiz = await montar();
    const franja = raiz.root.findAll(
      (n) => typeof n.type === 'string' && n.props.testID === 'franja-mes',
    )[0];
    const botones = franja.findAll(
      (n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button',
    );
    expect(botones.map((n) => n.props.accessibilityLabel)).toEqual(['Avisos', 'Pagar']);
  });

  it('el último día dice «hasta hoy»', async () => {
    programar([{ ...periodo('2026-10', 'PENDIENTE'), fechaLimite: '2026-10-02T00:00:00.000Z' }]);
    expect(todo(await montar())).toContain('$1.500.000, hasta hoy');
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
    expect(todo(raiz)).toContain('Te toca pagar octubre');
  });
});
