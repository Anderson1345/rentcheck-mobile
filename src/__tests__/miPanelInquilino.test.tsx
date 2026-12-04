// Mi panel del inquilino, rediseño (R3-B): cabecera, próximo pago, cómo pagar, accesos, "Tus pagos",
// "Tu contrato" y la última solicitud, cada bloque solo con datos; programado y finalizado sin los
// bloques que no aplican. API y router son dobles; el reloj está fijo (2 de octubre de 2026, Bogotá).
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
import { BotonInquilino as Boton } from '../componentes/v2/inquilino/BaseInquilino';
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
const BLOQUES = [
  'proximo-pago',
  'como-pagar',
  'accesos-panel',
  'tus-pagos',
  'tu-contrato',
  'ultima-solicitud',
];
// El "Copiar" de los datos de pago (el período por pagar ahora trae el suyo, el de la referencia).
const copiarDatosDePago = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && n.props.testID === 'como-pagar')
    .flatMap((bloque) =>
      bloque.findAll(
        (n) =>
          n.props.accessibilityRole === 'button' &&
          n.props.accessibilityLabel === undefined &&
          typeof n.props.onPress === 'function',
      ),
    );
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

  it('con todos los datos: próximo pago, cómo pagar, accesos, tus pagos, tu contrato y solicitudes, en ese orden', async () => {
    const raiz = await montar();
    expect(bloques(raiz)).toEqual(BLOQUES);
  });

  it('próximo pago: mes, chip "Faltan N días", monto, fecha límite con día de la semana y "Reportar pago"', async () => {
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu próximo pago · Octubre');
    expect(t).toContain('Sin reportar');
    expect(raiz.root.findAllByProps({ testID: 'arriendo-por-pagar' })).not.toHaveLength(0);
    expect(t).toContain('Faltan 3 días');
    expect(t).toContain('$ 1.850.000');
    expect(t).toContain('Fecha límite: lunes 5 de octubre');
    await pulsar(raiz, 'Reportar pago');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1' },
    });
  });

  it('vence hoy: chip "Vence hoy"', async () => {
    programar({
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        proximo_periodo: { ...PANEL.proximo_periodo!, fecha_limite: '2026-10-02T00:00:00.000Z' },
      },
    });
    const raiz = await montar();
    expect(todo(raiz)).toContain('Vence hoy');
  });

  it('R4-A: período EN_REVISION, sin plazo (ni rojo ni "Faltan"), "En revisión" y "Reemplazar comprobante" secundario', async () => {
    programar({
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        proximo_periodo: {
          periodo: '2026-09-01T00:00:00.000Z',
          fecha_limite: '2026-09-05T00:00:00.000Z',
          monto_centavos: 185_000_000,
          estado: 'EN_REVISION',
        },
      },
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).not.toMatch(/Vencido hace|Faltan|Falta 1 día|Vence hoy/);
    expect(t).toContain('En revisión');
    expect(t).toContain('Tu comprobante está en revisión');
    expect(raiz.root.findAllByProps({ testID: 'arriendo-en-revision' })).not.toHaveLength(0);
    await pulsar(raiz, 'Ver mi comprobante');
    expect(mockPush).toHaveBeenCalledWith('/pagos');
    expect(hayBoton(raiz, 'Reportar pago')).toBe(false);
    const boton = raiz.root
      .findAllByType(Boton)
      .find((b) => b.props.titulo === 'Reemplazar comprobante');
    expect(boton?.props.variante).toBe('secundario');
    await pulsar(raiz, 'Reemplazar comprobante');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/reportar-pago',
      params: { contratoId: 'c1' },
    });
  });

  it('R4-A: período PARCIAL conserva el plazo, el chip "Parcial" y "Reportar pago" primario', async () => {
    programar({
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        proximo_periodo: { ...PANEL.proximo_periodo!, estado: 'PARCIAL' },
      },
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Faltan 3 días');
    expect(t).toContain('Parcial');
    expect(t).not.toContain('Tu comprobante está en revisión');
    const boton = raiz.root.findAllByType(Boton).find((b) => b.props.titulo === 'Reportar pago');
    expect(boton?.props.titulo).toBe('Reportar pago');
    expect(boton?.props.variante).not.toBe('secundario');
    expect(hayBoton(raiz, 'Reemplazar comprobante')).toBe(false);
  });

  it('con períodos vencidos: chip "Vencido hace N días" y la línea de alerta con el total del servidor', async () => {
    programar({
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        estado_pago: 'en_mora',
        proximo_periodo: {
          periodo: '2026-09-01T00:00:00.000Z',
          fecha_limite: '2026-09-05T00:00:00.000Z',
          monto_centavos: 185_000_000,
          estado: 'VENCIDO',
        },
        periodos_vencidos: { cantidad: 2, total_pendiente_centavos: 370_000_000 },
      },
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu próximo pago · Septiembre');
    expect(t).toContain('Vencido hace 27 días');
    expect(t).toContain('2 períodos vencidos · Total pendiente $ 3.700.000');
    expect(hayBoton(raiz, 'Reportar pago')).toBe(true);
  });

  it('sin período pendiente: "Estás al día", sin chip de plazo ni "Reportar pago"', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, estado_pago: 'al_dia', proximo_periodo: null },
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Estás al día');
    expect(raiz.root.findAllByProps({ testID: 'arriendo-al-dia' })).not.toHaveLength(0);
    expect(t).not.toMatch(/Faltan|Vence hoy|Vencido hace/);
    expect(hayBoton(raiz, 'Reportar pago')).toBe(false);
    expect(t).not.toContain('períodos vencidos');
  });

  it('cómo pagar: el texto del arrendador y "Copiar"', async () => {
    const raiz = await montar();
    expect(todo(raiz)).toContain('Cómo pagar');
    expect(todo(raiz)).toContain('Bancolombia ahorros 123-456 a nombre de Marta Ríos');
    // El período por pagar ahora también trae su "Copiar" (la referencia): se pulsa el de los datos.
    await act(async () => copiarDatosDePago(raiz)[0].props.onPress());
    await esperar();
    expect(mockCopiar).toHaveBeenCalledWith('Bancolombia ahorros 123-456 a nombre de Marta Ríos');
    expect(todo(raiz)).toContain('Copiado');
  });

  it('sin datos_recaudo: la sección "Cómo pagar" no aparece', async () => {
    programar({ '/inquilino/contratos/c1': { ...DETALLE, datos_recaudo: null } });
    const raiz = await montar();
    expect(todo(raiz)).not.toContain('Cómo pagar');
    expect(bloques(raiz)).not.toContain('como-pagar');
  });

  it('accesos: Mi contrato, Estado de cuenta, Documentos y Nueva solicitud', async () => {
    const raiz = await montar();
    await pulsar(raiz, 'Mi contrato');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
    await pulsar(raiz, 'Estado de cuenta');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/estado-cuenta',
      params: { id: 'c1' },
    });
    await pulsar(raiz, 'Documentos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1', seccion: 'documentos' },
    });
    await pulsar(raiz, 'Nueva solicitud');
    expect(mockPush).toHaveBeenLastCalledWith('/nueva-solicitud');
  });

  it('"Tus pagos": la línea de los períodos del estado de cuenta, legible con lector, sin inventar "a tiempo"', async () => {
    const raiz = await montar();
    expect(todo(raiz)).toContain('Tus pagos');
    const linea = raiz.root.find(
      (n) =>
        typeof n.type === 'string' &&
        String(n.props.accessibilityLabel ?? '').startsWith('Historial de pagos'),
    );
    expect(linea.props.accessibilityLabel).toContain('enero: Pagado');
    expect(linea.props.accessibilityLabel).toContain('octubre: Por vencer');
    expect(todo(raiz)).not.toMatch(/a tiempo/);
  });

  it('si el estado de cuenta falla, "Tus pagos" no aparece y el resto sigue', async () => {
    programar({ '/inquilino/contratos/c1/estado-cuenta': new Error('sin red') });
    const raiz = await montar();
    expect(bloques(raiz)).not.toContain('tus-pagos');
    expect(bloques(raiz)).toContain('proximo-pago');
  });

  it('"Tu contrato": estado, días restantes del servidor, avance y fechas', async () => {
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu contrato');
    expect(t).toContain('Activo');
    expect(t).toContain('90');
    expect(t).toContain('días restantes');
    expect(t).toContain('1 ene. 2026');
    expect(t).toContain('31 dic. 2026');
    // 274 de 364 días transcurridos el 2 de octubre.
    const [barra] = porTestId(raiz, 'avance-contrato');
    expect(barra.props.style).toEqual(expect.arrayContaining([{ width: '75%' }]));
  });

  it('"Solicitudes": la más reciente con su miniatura, urgencia, "hace N días" y estado; abre su detalle', async () => {
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Goteo en el lavaplatos');
    expect(t).toContain('Urgencia media · hace 2 días');
    expect(t).toContain('En proceso');
    expect(t).not.toContain('Bombillo del pasillo');
    expect(porTestId(raiz, 'miniatura-solicitud')).toHaveLength(1);
    await pulsar(raiz, 'Goteo en el lavaplatos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/solicitud/[id]',
      params: { id: 's2' },
    });
    await act(async () => {
      raiz.root
        .find(
          (n) => n.props.accessibilityRole === 'link' && n.props.accessibilityLabel === 'Ver todas',
        )
        .props.onPress();
    });
    expect(mockPush).toHaveBeenLastCalledWith('/solicitudes');
  });

  it('una solicitud sin foto muestra el icono (sin miniatura)', async () => {
    programar({ '/inquilino/solicitudes?contratoId=c1': [solicitud('s1')] });
    const raiz = await montar();
    expect(todo(raiz)).toContain('Solicitud s1');
    expect(porTestId(raiz, 'miniatura-solicitud')).toHaveLength(0);
  });

  it('sin solicitudes: la sección no aparece', async () => {
    programar({ '/inquilino/solicitudes?contratoId=c1': [] });
    const raiz = await montar();
    expect(bloques(raiz)).not.toContain('ultima-solicitud');
    expect(todo(raiz)).not.toContain('Ver todas');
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

  it('PROGRAMADO: "Tu contrato empieza el …", accesos de lectura y sin pago, cómo pagar ni historial', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'PROGRAMADO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': PROGRAMADO,
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu contrato empieza el 1 de febrero de 2027');
    expect(t).toContain('Programado');
    expect(hayBoton(raiz, 'Reportar pago')).toBe(false);
    expect(t).not.toContain('Cómo pagar');
    expect(t).not.toContain('Tus pagos');
    expect(hayBoton(raiz, 'Nueva solicitud')).toBe(false);
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1/estado-cuenta');
    await pulsar(raiz, 'Mi contrato');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1' },
    });
    await pulsar(raiz, 'Documentos');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]',
      params: { id: 'c1', seccion: 'documentos' },
    });
  });

  it('finalizado: el mensaje del estado y los accesos de consulta, sin pago ni solicitudes nuevas', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'VENCIDO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': { contratoFinalizado: true, estado: 'VENCIDO' },
    });
    const raiz = await montar();
    const t = todo(raiz);
    expect(t).toContain('Tu contrato finalizó.');
    expect(hayBoton(raiz, 'Reportar pago')).toBe(false);
    expect(t).not.toContain('Cómo pagar');
    expect(hayBoton(raiz, 'Nueva solicitud')).toBe(false);
    await pulsar(raiz, 'Estado de cuenta');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/estado-cuenta',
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
      '/inquilino/contratos/c1/panel': {
        ...PANEL,
        proximo_periodo: { ...PANEL.proximo_periodo!, referencia: 'REF-7K3QX-M9R2P' },
      },
    });
    const raiz = await montar();
    expect(todo(raiz)).toContain('REF-7K3QX-M9R2P');
    expect(todo(raiz)).toContain('Escríbela en la descripción de tu transferencia.');
    await act(async () => porEtiqueta(raiz, 'Copiar referencia de pago')[0].props.onPress());
    await esperar();
    expect(mockCopiar).toHaveBeenCalledWith('REF-7K3QX-M9R2P');
  });

  it('contrato VENCIDO con deuda: la deuda del panel, cómo pagar y "Reportar pago" del más antiguo', async () => {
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
    expect(t).toContain('Tu próximo pago · Agosto');
    expect(t).toContain('REF-AGO00-BBBBB');
    expect(t).toContain('Cómo pagar');
    expect(t).toContain('@marta.rios');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1/estado-cuenta');
    await pulsar(raiz, 'Reportar pago');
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
    expect(t).not.toContain('Cómo pagar');
    expect(hayBoton(raiz, 'Reportar pago')).toBe(false);
    expect(bloques(raiz)).not.toContain('proximo-pago');
  });
});

// ---------------------------------------------------------------------------------------------
// P1-A2: puntualidad "N de M pagos a tiempo" (B-87). Viene del servidor; la app no la calcula.

describe('P1-A2: puntualidad en Mi panel', () => {
  const LINEA = /pagos a tiempo/;
  const hayLinea = (raiz: Awaited<ReturnType<typeof montar>>) => LINEA.test(todo(raiz));
  const cerrado = (estado: 'VENCIDO' | 'TERMINADO_ANTICIPADAMENTE', extra: object = {}) => ({
    contratoFinalizado: true,
    estado,
    periodos_vencidos: { cantidad: 0, total_pendiente_centavos: 0, periodos: [] },
    ...extra,
  });

  it('contrato ACTIVO: "N de M pagos a tiempo" dentro de "Tus pagos"', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, puntualidad: { a_tiempo: 8, total: 9 } },
    });
    const raiz = await montar();
    expect(todo(raiz)).toContain('8 de 9 pagos a tiempo');
    const tusPagos = raiz.root.findAll(
      (n) => typeof n.type === 'string' && n.props.testID === 'tus-pagos',
    );
    expect(tusPagos).toHaveLength(1);
    expect(
      tusPagos[0].findAll((n) => n.props.children === '8 de 9 pagos a tiempo').length,
    ).toBeGreaterThan(0);
  });

  it('total 0: no se muestra la línea (nada de "0 de 0")', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, puntualidad: { a_tiempo: 0, total: 0 } },
    });
    const raiz = await montar();
    expect(hayLinea(raiz)).toBe(false);
    expect(todo(raiz)).not.toContain('0 de 0');
  });

  it('un 0 de 3 sí se muestra (hay períodos vencidos y ninguno a tiempo)', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, puntualidad: { a_tiempo: 0, total: 3 } },
    });
    expect(todo(await montar())).toContain('0 de 3 pagos a tiempo');
  });

  it('si la API no manda puntualidad, no se muestra', async () => {
    const raiz = await montar();
    expect(hayLinea(raiz)).toBe(false);
  });

  it('si el estado de cuenta falla, la puntualidad del panel se sigue mostrando', async () => {
    programar({
      '/inquilino/contratos/c1/panel': { ...PANEL, puntualidad: { a_tiempo: 8, total: 9 } },
      '/inquilino/contratos/c1/estado-cuenta': new Error('sin conexión'),
    });
    expect(todo(await montar())).toContain('8 de 9 pagos a tiempo');
  });

  it('contrato cerrado sin deuda: también muestra la puntualidad', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'VENCIDO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': cerrado('VENCIDO', {
        puntualidad: { a_tiempo: 11, total: 12 },
      }),
    });
    const t = todo(await montar());
    expect(t).toContain('Tu contrato finalizó.');
    expect(t).toContain('11 de 12 pagos a tiempo');
  });

  it('contrato cerrado con deuda: la puntualidad junto a los vencidos', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'TERMINADO_ANTICIPADAMENTE', estado_pago: null })],
      '/inquilino/contratos/c1/panel': cerrado('TERMINADO_ANTICIPADAMENTE', {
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
      }),
      '/inquilino/contratos/c1': DETALLE,
    });
    const t = todo(await montar());
    expect(t).toContain('1 período vencido · Total pendiente $ 1.850.000');
    expect(t).toContain('5 de 6 pagos a tiempo');
  });

  it('contrato cerrado con total 0: no se muestra la línea', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'VENCIDO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': cerrado('VENCIDO', {
        puntualidad: { a_tiempo: 0, total: 0 },
      }),
    });
    expect(hayLinea(await montar())).toBe(false);
  });

  it('PROGRAMADO queda igual: sin puntualidad ni "Tus pagos"', async () => {
    programar({
      '/inquilino/contratos': [resumen({ estado: 'PROGRAMADO', estado_pago: null })],
      '/inquilino/contratos/c1/panel': {
        contratoFinalizado: false,
        estado: 'PROGRAMADO',
        fecha_inicio: '2027-01-01T00:00:00.000Z',
        fecha_fin: '2027-12-31T00:00:00.000Z',
      },
    });
    const raiz = await montar();
    expect(hayLinea(raiz)).toBe(false);
    expect(todo(raiz)).not.toContain('Tus pagos');
  });
});
