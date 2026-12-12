// Mi panel del inquilino (v5, RD5-7): cabecera, el mes que manda con cómo pagar, el cuaderno de pagos y
// la fila del contrato; programado y finalizado sin lo que no aplica. Los seis casos del mes se prueban en
// componentes/v5/inquilino. API y router son dobles; el reloj está fijo (2 de octubre de 2026, Bogotá).
import { act, type ReactTestRenderer } from 'react-test-renderer';

import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import type { EstadoCuenta, PeriodoCuenta } from '../api/contratos';
import type {
  ContratoInquilinoDetalle,
  ContratoInquilinoResumen,
  PanelContratoActivo,
  PanelContratoInquilino,
} from '../api/inquilino';
import type { SolicitudInquilino } from '../api/mantenimiento';
import { Boton } from '../componentes/v5/Boton';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
const mockCopiar = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: (...a: unknown[]) => mockCopiar(...a) }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn(), patch: jest.fn() },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

// ---- Datos (hoy: viernes 2 de octubre de 2026 en Bogotá) ----

const resumen = (extra: Partial<ContratoInquilinoResumen> = {}): ContratoInquilinoResumen => ({
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: 'al_dia',
  ...extra,
});

const PANEL: PanelContratoActivo = {
  contrato_id: 'c1',
  estado: 'ACTIVO',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  dias_restantes: 90,
  canon_vigente_centavos: 185_000_000,
  estado_pago: 'pendiente',
  proximo_periodo: {
    periodo: '2026-10-01T00:00:00.000Z',
    fecha_limite: '2026-10-05T00:00:00.000Z',
    monto_centavos: 185_000_000,
    estado: 'PENDIENTE',
    referencia: 'REF-AAAAA-BBBBB',
  },
  periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
};

const DETALLE = {
  contratoId: 'c1',
  unidad: { id: 'u1' },
  estado: 'ACTIVO',
  programado: false,
  datos_recaudo: 'Bancolombia ahorros 123-456 a nombre de Marta Ríos',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
} as unknown as ContratoInquilinoDetalle;

const periodo = (mes: string, estado: PeriodoCuenta['estado']): PeriodoCuenta => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 185_000_000,
  estado,
  montoAprobadoCentavos: estado === 'PAGADO' ? 185_000_000 : 0,
});
const MESES_2026 = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map(
  (m) => `2026-${m}`,
);
const CUENTA: EstadoCuenta = {
  estadoPago: 'pendiente',
  periodos: MESES_2026.map((m) => periodo(m, m === '2026-10' ? 'PENDIENTE' : 'PAGADO')),
};

const solicitud = (id: string, extra: Partial<SolicitudInquilino> = {}): SolicitudInquilino => ({
  id,
  arrendador_id: 'a1',
  unidad_id: 'u1',
  inquilino_id: 'i1',
  descripcion: `Solicitud ${id}`,
  urgencia: 'MEDIO',
  estado: 'PENDIENTE',
  creado_en: '2026-09-30T15:00:00.000Z',
  actualizado_en: '2026-09-30T15:00:00.000Z',
  adjunto_url: null,
  adjunto_tipo: null,
  ...extra,
});
const SOLICITUDES = [
  solicitud('s2', {
    descripcion: 'Goteo en el lavaplatos',
    estado: 'EN_PROCESO',
    adjunto_tipo: 'IMAGEN',
    adjunto_url: 'https://b.test/s/s2.jpg?token=FIRMA',
  }),
  solicitud('s1', { descripcion: 'Bombillo del pasillo', creado_en: '2026-08-01T15:00:00.000Z' }),
];

/** Lo que responde cada ruta; un Error se lanza; `undefined` es 404. */
let rutas: Record<string, unknown> = {};
function programar(extra: Record<string, unknown> = {}) {
  rutas = {
    '/inquilino/contratos': [resumen()],
    '/inquilino/contratos/c1/panel': PANEL,
    '/inquilino/contratos/c1': DETALLE,
    '/inquilino/contratos/c1/estado-cuenta': CUENTA,
    '/inquilino/solicitudes?contratoId=c1': SOLICITUDES,
    '/inquilino/alertas/conteo': { no_leidas: 0 },
    '/pagos/mios?contratoId=c1': [],
    '/inquilino/contratos/c1/recibos': [],
    ...extra,
  };
}

beforeEach(() => {
  mockGet.mockReset();
  mockPush.mockReset();
  mockCopiar.mockReset().mockResolvedValue(true);
  mockGet.mockImplementation(async (url: string) => {
    const valor = rutas[url];
    if (valor === undefined) throw new Error(`Ruta inesperada: ${url}`);
    if (valor instanceof Error) throw valor;
    return valor;
  });
  programar();
  fijarReloj();
});
afterEach(() => restaurarReloj());

const montar = async () =>
  (
    await renderizarPantalla(
      <ContratoSeleccionadoProvider>
        <MiPanel />
      </ContratoSeleccionadoProvider>,
      sesion,
    )
  ).raiz;

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const todo = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const pulsar = async (raiz: ReactTestRenderer, titulo: string) => {
  await act(async () => {
    const porEtiqueta = raiz.root.findAll((n) => typeof n.props.onPress === "function" && n.props.accessibilityRole === "button" && n.props.accessibilityLabel === titulo)[0];
    (porEtiqueta ?? botonDe(raiz, titulo)).props.onPress();
  });
  await esperar();
};
/** Los bloques de Mi panel que hay en pantalla, en orden (solo nodos nativos, sin repetir). */
const BLOQUES = ['bloque-mes', 'como-pagar', 'cuaderno-pagos'];
const FILA_CONTRATO = 'Contrato hasta el 31 de diciembre de 2026';
/** La cuenta con otro estado en octubre (y, si se pide, otra fecha límite). */
const cuentaCon = (extra: Partial<PeriodoCuenta>, mes = '2026-10'): EstadoCuenta => ({
  ...CUENTA,
  periodos: CUENTA.periodos.map((p) =>
    p.periodo.startsWith(mes) ? { ...p, ...extra } : p,
  ),
});
const copiarDatosDePago = (raiz: ReactTestRenderer) =>
  raiz.root.findAll(
    (n) =>
      n.props.accessibilityLabel === 'Copiar datos de pago' && typeof n.props.onPress === 'function',
  );
const botonV5 = (raiz: ReactTestRenderer, titulo: string) =>
  raiz.root.findAllByType(Boton).find((b) => b.props.titulo === titulo);
const bloques = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && BLOQUES.includes(n.props.testID))
    .map((n) => n.props.testID as string);
const porTestId = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

// ---------------------------------------------------------------------------------------------

describe('Mi panel ACTIVO: bloques y orden', () => {
  it('cabecera: "Hola, {nombre}" e "{inmueble} · {unidad}" (abre Mis contratos)', async () => {
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Hola, Camilo Pardo');
    expect(t).toContain('Calle 45 # 12-30 · Apto 302');
    const selector = raiz.root.find(
      (n) =>
        typeof n.props.onPress === 'function' &&
        String(n.props.accessibilityLabel ?? '').startsWith('Cambiar de contrato'),
    );
    await act(async () => selector.props.onPress());
    expect(mockPush).toHaveBeenCalledWith('/mis-contratos');
  });

  it('con todos los datos: el mes, cómo pagar y el cuaderno, en ese orden, y la fila del contrato', async () => {
    const raiz = await montar();
    expect(bloques(raiz)).toEqual(BLOQUES);
    expect(todo(raiz)).toContain(FILA_CONTRATO);
  });

  it('por pagar: fecha límite, plazo, monto y "Enviar comprobante" del mes', async () => {
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Octubre: paga antes del 5 de octubre');
    expect(raiz.root.findAllByProps({ testID: 'ventana-sinReportar' })).not.toHaveLength(0);
    expect(t).toContain('Faltan 3 días.');
    expect(t).toContain('$ 1.850.000');
    await pulsar(raiz, 'Enviar comprobante');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-10-01' },
    });
  });

  it('vence hoy: "Vence hoy."', async () => {
    programar({
      '/inquilino/contratos/c1/estado-cuenta': cuentaCon({
        fechaLimite: '2026-10-02T00:00:00.000Z',
      }),
    });
    const raiz = await montar();
    expect(todo(raiz)).toContain('Vence hoy.');
  });

  it('período EN_REVISION: sin plazo (ni "Faltan" ni vencido), "está en revisión" y sin botón de envío', async () => {
    programar({
      '/inquilino/contratos/c1/estado-cuenta': cuentaCon({ estado: 'EN_REVISION' }, '2026-09'),
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).not.toMatch(/Vencido hace|Faltan|Falta 1 día|Vence hoy/);
    expect(t).toContain('Septiembre está en revisión');
    expect(raiz.root.findAllByProps({ testID: 'ventana-revision' })).not.toHaveLength(0);
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
  });

  it('período PARCIAL: lo que falta y "Enviar comprobante" en ámbar', async () => {
    programar({
      '/inquilino/contratos/c1/estado-cuenta': cuentaCon({
        estado: 'PARCIAL',
        montoAprobadoCentavos: 100_000_000,
      }),
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Octubre está pagado en parte');
    expect(t).toContain('Faltan $ 850.000 para completar el arriendo.');
    expect(t).not.toContain('está revisando el comprobante');
    expect(botonV5(raiz, 'Enviar comprobante')?.props.variante).toBe('ambar');
  });

  it('con períodos vencidos: "Vencido hace N días" y la línea de alerta con el total del servidor', async () => {
    programar({
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        estado_pago: 'en_mora',
        periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 370_000_000 },
      },
      '/inquilino/contratos/c1/estado-cuenta': cuentaCon({ estado: 'VENCIDO' }, '2026-09'),
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Septiembre está vencido');
    expect(t).toContain('Vencido hace 27 días');
    expect(t).toContain('2 períodos vencidos · Total pendiente $ 3.700.000');
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(true);
  });

  it('todo al día: "Octubre está pagado", sin plazo ni "Enviar comprobante"', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, estado_pago: 'al_dia', proximo_periodo: null },
      '/inquilino/contratos/c1/estado-cuenta': cuentaCon({ estado: 'PAGADO' }),
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Octubre está pagado');
    expect(raiz.root.findAllByProps({ testID: 'ventana-pagado' })).not.toHaveLength(0);
    expect(t).not.toMatch(/Faltan|Vence hoy|Vencido hace/);
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
    expect(t).not.toContain('períodos vencidos');
  });

  it('cómo pagar: el texto del arrendador y "Copiar"', async () => {
    const raiz = await montar();
    expect(todo(raiz)).toContain('Datos de recaudo');
    expect(todo(raiz)).toContain('Bancolombia ahorros 123-456 a nombre de Marta Ríos');
    await act(async () => copiarDatosDePago(raiz)[0].props.onPress());
    await esperar();
    expect(mockCopiar).toHaveBeenCalledWith('Bancolombia ahorros 123-456 a nombre de Marta Ríos');
    expect(todo(raiz)).toContain('Datos copiados');
  });

  it('sin datos_recaudo: los datos de recaudo no aparecen', async () => {
    programar({ '/inquilino/contratos/c1': { ...DETALLE, datos_recaudo: null } });
    const raiz = await montar();
    expect(todo(raiz)).not.toContain('Datos de recaudo');
    expect(bloques(raiz)).not.toContain('como-pagar');
  });

  it('el contrato es una fila que abre Mi contrato; el Inicio ya no tiene accesos ni "Nueva solicitud"', async () => {
    const raiz = await montar();
    await pulsar(raiz, FILA_CONTRATO);
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
    expect(porTestId(raiz, 'accesos-panel')).toHaveLength(0);
    expect(hayBoton(raiz, 'Nueva solicitud')).toBe(false);
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/solicitudes?contratoId=c1');
    expect(todo(raiz)).not.toContain('Goteo en el lavaplatos');
  });

  it('"Tu cuaderno de pagos": los meses del estado de cuenta, legibles con lector, sin inventar "a tiempo"', async () => {
    const raiz = await montar();
    expect(todo(raiz)).toContain('Tu cuaderno de pagos');
    const etiquetas = raiz.root
      .findAll((n) => typeof n.props.accessibilityLabel === 'string')
      .map((n) => String(n.props.accessibilityLabel));
    expect(etiquetas).toContain('Septiembre de 2026: Pagado, $ 1.850.000');
    expect(etiquetas).toContain('Octubre de 2026: Por pagar, $ 1.850.000');
    expect(todo(raiz)).not.toMatch(/a tiempo/);
  });

  it('si el estado de cuenta falla, no se inventa el mes: aviso con "Reintentar" y la fila de datos no aparece', async () => {
    programar({ '/inquilino/contratos/c1/estado-cuenta': new Error('sin red') });
    const raiz = await montar();
    expect(bloques(raiz)).toEqual([]);
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
  });

  it('mientras carga el panel: esqueleto con la forma de los bloques', async () => {
    mockGet.mockImplementation(async (url: string) => {
      if (url === '/inquilino/contratos') return [resumen()];
      return new Promise(() => undefined);
    });
    const raiz = await montar();
    await esperar();
    expect(porTestId(raiz, 'esqueleto-mi-panel')).toHaveLength(1);
  });
});

describe('Mi panel PROGRAMADO y finalizado', () => {
  const PROGRAMADO: PanelContratoInquilino = {
    contratoFinalizado: false,
    programado: true,
    estado: 'PROGRAMADO',
    fecha_inicio: '2027-02-01T00:00:00.000Z',
    fecha_fin: '2028-01-31T00:00:00.000Z',
  };

  it('PROGRAMADO: "Tu contrato empieza el …", la fila del contrato y sin pago, cómo pagar ni historial', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'PROGRAMADO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': PROGRAMADO,
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu contrato empieza el 1 de febrero de 2027');
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
    expect(t).not.toContain('Datos de recaudo');
    expect(t).not.toContain('cuaderno de pagos');
    expect(hayBoton(raiz, 'Nueva solicitud')).toBe(false);
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1/estado-cuenta');
    await pulsar(raiz, 'Contrato hasta el 31 de enero de 2028');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
  });

  it('finalizado: el mensaje del estado y la fila del contrato, sin pago ni solicitudes nuevas', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'VENCIDO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': { contratoFinalizado: true, estado: 'VENCIDO' },
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu contrato finalizó.');
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
    expect(t).not.toContain('Datos de recaudo');
    expect(hayBoton(raiz, 'Nueva solicitud')).toBe(false);
    await pulsar(raiz, FILA_CONTRATO);
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
  });
});

// ---------------------------------------------------------------------------------------------
// P1-A1: cómo pagar con llave Bre-B, referencia y contrato cerrado con deuda (B-88).

describe('P1-A1: Mi panel — llave, referencia y contrato cerrado con deuda', () => {
  const ARRENDADOR = { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: '@marta.rios' };
  const detalleCon = (arrendador: object, recaudo: string | null = DETALLE.datos_recaudo) =>
    ({ ...DETALLE, datos_recaudo: recaudo, arrendador }) as unknown as ContratoInquilinoDetalle;
  const porEtiqueta = (raiz: ReactTestRenderer, etiqueta: string) =>
    raiz.root.findAll(
      (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
    );
  const periodoPanel = (iso: string, referencia: string) => ({
    periodo: `${iso}T00:00:00.000Z`,
    fecha_limite: `${iso.slice(0, 8)}05T00:00:00.000Z`,
    monto_centavos: 185_000_000,
    estado: 'VENCIDO',
    referencia,
  });

  it('cómo pagar con llave: nombre, llave y "Copiar llave Bre-B" copia el valor exacto', async () => {
    programar({ '/inquilino/contratos/c1': detalleCon(ARRENDADOR) });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Marta Ríos');
    expect(t).toContain('@marta.rios');
    await act(async () => porEtiqueta(raiz, 'Copiar llave Bre-B')[0].props.onPress());
    await esperar();
    expect(mockCopiar).toHaveBeenCalledTimes(1);
    expect(mockCopiar).toHaveBeenCalledWith('@marta.rios');
  });

  it('sin llave pero con recaudo: lo avisa y los datos siguen a la vista', async () => {
    programar({ '/inquilino/contratos/c1': detalleCon({ ...ARRENDADOR, llave_breb: null }) });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu arrendador aún no registró su llave Bre-B; usa los datos de recaudo.');
    expect(t).toContain('Bancolombia ahorros 123-456 a nombre de Marta Ríos');
    expect(porEtiqueta(raiz, 'Copiar llave Bre-B')).toHaveLength(0);
  });

  it('el período por pagar muestra su referencia con "Copiar"', async () => {
    programar({
      '/inquilino/contratos/c1/estado-cuenta': cuentaCon({ referencia: 'REF-7K3QX-M9R2P' }),
    });
    const raiz = await montar();
    expect(todo(raiz)).toContain('REF-7K3QX-M9R2P');
    expect(todo(raiz)).toContain('Escríbela en la descripción de tu transferencia.');
    await act(async () => porEtiqueta(raiz, 'Copiar referencia de pago')[0].props.onPress());
    await esperar();
    expect(mockCopiar).toHaveBeenCalledWith('REF-7K3QX-M9R2P');
  });

  it('contrato VENCIDO con deuda: la deuda del panel, cómo pagar y "Enviar comprobante" del más antiguo', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'VENCIDO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: true,
        estado: 'VENCIDO',
        periodos_vencidos: {
          cantidad: 2,
          total_pendiente_centavos: 370_000_000,
          periodos: [
            periodoPanel('2026-09-01', 'REF-SEPT0-AAAAA'),
            periodoPanel('2026-08-01', 'REF-AGO00-BBBBB'),
          ],
        },
      },
      '/inquilino/contratos/c1': detalleCon(ARRENDADOR),
    });
    const raiz = await montar();
    await esperar(); // el detalle se pide después de leer el panel
    const t = todo(raiz);
    expect(t).toContain('Tu contrato finalizó.');
    expect(t).toContain('2 períodos vencidos · Total pendiente $ 3.700.000');
    expect(t).toContain('Agosto está vencido');
    expect(t).toContain('REF-AGO00-BBBBB');
    expect(t).toContain('Datos de recaudo');
    expect(t).toContain('@marta.rios');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1/estado-cuenta');
    await pulsar(raiz, 'Enviar comprobante');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1', periodo: '2026-08-01' },
    });
  });

  it('contrato cerrado sin deuda: como antes, sin tarjeta de pago ni cómo pagar', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'TERMINADO_ANTICIPADAMENTE', estado_pago: null })],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: true,
        estado: 'TERMINADO_ANTICIPADAMENTE',
        periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
      },
      '/inquilino/contratos/c1': detalleCon(ARRENDADOR, null),
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu contrato terminó de forma anticipada.');
    expect(t).not.toContain('períodos vencidos');
    expect(t).not.toContain('Datos de recaudo');
    expect(hayBoton(raiz, 'Enviar comprobante')).toBe(false);
    expect(bloques(raiz)).not.toContain('bloque-mes');
  });
});

// ---------------------------------------------------------------------------------------------
// P1-A2: la puntualidad (B-87) no está en el diseño v5 del Inicio (capturas 42–47): no se muestra.

describe('P1-A2: el Inicio v5 no muestra la puntualidad', () => {
  const LINEA = /pagos a tiempo/;

  it('contrato ACTIVO: aunque el panel la traiga, no hay línea de puntualidad', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, puntualidad: { a_tiempo: 8, total: 9 } },
    });
    expect(todo(await montar())).not.toMatch(LINEA);
  });

  it('contrato cerrado con deuda: quedan los vencidos, sin la puntualidad', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'TERMINADO_ANTICIPADAMENTE', estado_pago: null })],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: true,
        estado: 'TERMINADO_ANTICIPADAMENTE',
        periodos_vencidos: {
          cantidad: 1,
          total_pendiente_centavos: 185_000_000,
          periodos: [
            {
              periodo: '2026-09-01T00:00:00.000Z',
              fecha_limite: '2026-09-05T00:00:00.000Z',
              monto_centavos: 185_000_000,
              estado: 'VENCIDO',
              referencia: 'REF-AAAAA-BBBBB',
            },
          ],
        },
        puntualidad: { a_tiempo: 5, total: 6 },
      },
      '/inquilino/contratos/c1': DETALLE,
    });
    const raiz = await montar();
    await esperar();
    const t = todo(raiz);
    expect(t).toContain('1 período vencido · Total pendiente $ 1.850.000');
    expect(t).not.toMatch(LINEA);
  });
});
