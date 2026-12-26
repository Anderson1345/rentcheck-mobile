// Contratos del arrendador (E5-A, R2-B): lista con búsqueda y grupos, el contrato como documento,
// accesos y "Cambiar o terminar" (v5, RD5-6), y las pantallas de documentos y de código de acceso.
import * as SecureStore from 'expo-secure-store';
import { Alert, Linking, RefreshControl, ScrollView, Share, StyleSheet } from 'react-native';
import { act } from 'react-test-renderer';

import ContratosTab from '../../app/(arrendador)/(pestanas)/contratos-arrendador';
import Cambiar from '../../app/(arrendador)/contrato/[id]/cambiar';
import ComoTermina from '../../app/(arrendador)/contrato/[id]/como-termina';
import Papeles from '../../app/(arrendador)/contrato/[id]/papeles';
import YaVive from '../../app/(arrendador)/contrato/ya-vive';
import Terminados from '../../app/(arrendador)/contratos-terminados';
import Acceso from '../../app/(arrendador)/contrato/[id]/acceso';
import Documentos from '../../app/(arrendador)/contrato/[id]/documentos';
import Detalle from '../../app/(arrendador)/contrato/[id]/index';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type {
  ContratoDetalle,
  ContratoResumen,
  DocumentoContrato,
  EstadoCuenta,
  PeriodoCuenta,
} from '../api/contratos';
import { reiniciarRegistroEnMemoria } from '../cobro/registro';
import { borradorInicial } from '../contratos/esquemas';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import type { DatosSesion } from '../sesion/tipos';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { rutaCobrar } from '../inicio/cola';
import { v6 } from '../tema';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDescargar = jest.fn();
const mockCompartir = jest.fn();
const mockBorrar = jest.fn();
const mockCopiar = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => <View testID="codigo-qr" {...props} />,
  };
});
jest.mock('expo-secure-store', () => {
  const datosLlavero = new Map<string, string>();
  return {
    __datos: datosLlavero,
    getItemAsync: async (clave: string) => datosLlavero.get(clave) ?? null,
    setItemAsync: async (clave: string, valor: string) => {
      datosLlavero.set(clave, valor);
    },
  };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: (...a: unknown[]) => mockCopiar(...a) }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: (...a: unknown[]) => mockDescargar(...a),
  deleteAsync: (...a: unknown[]) => mockBorrar(...a),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const resumen = (extra: Partial<ContratoResumen> & { id: string }): ContratoResumen =>
  contratoListaEjemplo(extra);
const DETALLE: ContratoDetalle = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-10-01T00:00:00.000Z',
  fecha_fin: '2027-09-30T00:00:00.000Z',
  canon_centavos: 250_000_000,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  dia_pago: 5,
  deposito_centavos: null,
  datos_recaudo: 'Cuenta de ahorros 123',
  estado_pago: 'AL_DIA',
  vinculado: false,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  codigo_acceso: { codigo: 'RC-AB3D-9KPX', expira_en: '2099-10-08T12:00:00.000Z' },
  incrementos_ipc: [],
  aviso_no_renovacion: { estado: 'NINGUNO', dado_por: null, dado_en: null, motivo: null },
  terminacion_anticipada: {
    estado: 'NINGUNA',
    solicitada_por: null,
    solicitada_en: null,
    motivo: null,
    fecha_efectiva: null,
  },
};
const DOC: DocumentoContrato = {
  id: 'd1',
  tipo: 'CONTRATO_ORIGINAL',
  version: 1,
  generado_en: '2026-10-01T15:00:00.000Z',
  hash_sha256: 'abc',
  url_firmada: 'https://b.test/s/doc1.pdf?token=SECRETO1',
};

/** Un período del estado de cuenta (fecha límite el día 5 del mes). */
const periodo = (mes: string, estado: PeriodoCuenta['estado']): PeriodoCuenta => ({
  periodo: `${mes}T00:00:00.000Z`,
  fechaLimite: `${mes.slice(0, 8)}05T00:00:00.000Z`,
  canonVigenteCentavos: 250_000_000,
  montoAprobadoCentavos: estado === 'PARCIAL' ? 100_000_000 : 0,
  estado,
});

const datos: {
  lista: ContratoResumen[];
  detalle: ContratoDetalle;
  docs: DocumentoContrato[];
  /** null: el estado de cuenta responde con error. */
  cuenta: EstadoCuenta | null;
} = {
  lista: [],
  detalle: DETALLE,
  docs: [DOC],
  cuenta: { estadoPago: 'al_dia', periodos: [] },
};

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });
  await esperar();
};
const qr = (raiz: Raiz) => raiz.root.findAll((n) => n.props.testID === 'codigo-qr')[0];

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [
    mockGet,
    mockPost,
    mockPush,
    mockBack,
    mockReplace,
    mockDescargar,
    mockCompartir,
    mockBorrar,
    mockCopiar,
  ]) {
    m.mockReset();
  }
  mockParams = { id: 'c1' };
  Object.assign(datos, {
    lista: [],
    detalle: DETALLE,
    docs: [DOC],
    cuenta: { estadoPago: 'al_dia', periodos: [] },
  });
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos') return datos.lista;
    if (ruta === '/contratos/c1') return datos.detalle;
    if (ruta === '/contratos/c1/documentos') return datos.docs;
    // N1-A: Documentos del contrato ahora trae también la lista de paz y salvo.
    if (ruta === '/contratos/c1/paz-y-salvo') return [];
    if (ruta === '/contratos/c1/estado-cuenta') {
      if (!datos.cuenta) throw new ErrorSinConexion();
      return datos.cuenta;
    }
    throw new Error(`GET inesperado ${ruta}`);
  });
  mockDescargar.mockResolvedValue({ status: 200, uri: 'file:///cache/contrato-c1-v1.pdf' });
  mockCompartir.mockResolvedValue(undefined);
  mockBorrar.mockResolvedValue(undefined);
  mockCopiar.mockResolvedValue(true);
});

describe('Pestaña Contratos (R2-B)', () => {
  const montar = async (pantalla = <ContratosTab />) => {
    const r = await renderizarPantalla(pantalla);
    await esperar();
    return r;
  };
  /** Una persona con contrato vigente (su cara) o un contrato terminado (su fila). */
  const esContrato = (testID: unknown) => /^(cara-|fila-contrato$)/.test(String(testID ?? ''));
  /** Los nombres de un grupo de la lista, en orden. */
  const enGrupo = (raiz: Raiz, testID: string) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.testID === testID)
      .flatMap((g) => g.findAll((n) => typeof n.type === 'string' && esContrato(n.props.testID)))
      .map((n) => String(n.props.accessibilityLabel).split(',')[0]);
  const visibles = (raiz: Raiz) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && esContrato(n.props.testID))
      .map((n) => String(n.props.accessibilityLabel).split(',')[0]);
  const buscar = async (raiz: Raiz, texto: string) => {
    if (hayBoton(raiz, 'Buscar')) await pulsar(raiz, 'Buscar');
    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Buscar' && !!n.props.onChangeText)
        .props.onChangeText(texto),
    );
  };
  const fila = (raiz: Raiz, nombre: string) =>
    raiz.root.find(
      (n) =>
        esContrato(n.props.testID) &&
        typeof n.type !== 'string' &&
        !!n.props.onPress &&
        n.findAll((h) => h.props.children === nombre).length > 0,
    );
  const textosDeFila = (raiz: Raiz, nombre: string) =>
    fila(raiz, nombre)
      .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
      .map((n) => n.props.children as string);

  // Al día, en mora, sin vincular, programado y dos cerrados (uno con deuda).
  const LISTA = [
    resumen({ id: 'a', vinculado: true, inquilino: { id: 'q1', nombre: 'José Peña' } }),
    resumen({
      id: 'm',
      vinculado: true,
      estado_pago: 'EN_MORA',
      unidad: { id: 'u2', nombre: 'Local 5', tipo: 'LOCAL' },
      inquilino: { id: 'q2', nombre: 'Laura Mejía' },
    }),
    resumen({
      id: 's',
      unidad: { id: 'u3', nombre: 'Casa Laureles', tipo: 'CASA' },
      inquilino: { id: 'q3', nombre: 'Andrés Velásquez' },
    }),
    resumen({
      id: 'p',
      estado: 'PROGRAMADO',
      estado_pago: 'PENDIENTE',
      unidad: { id: 'u4', nombre: 'Apto 601', tipo: 'APARTAMENTO' },
      inquilino: { id: 'q4', nombre: 'Paula Herrera' },
    }),
    resumen({
      id: 'v',
      estado: 'VENCIDO',
      estado_pago: 'EN_MORA',
      unidad: { id: 'u5', nombre: 'Apto 101', tipo: 'APARTAMENTO' },
      inquilino: { id: 'q5', nombre: 'Marta Ríos' },
    }),
    resumen({
      id: 'x',
      estado: 'CANCELADO',
      estado_pago: 'PENDIENTE',
      unidad: { id: 'u6', nombre: 'Bodega', tipo: 'LOCAL' },
      inquilino: { id: 'q6', nombre: 'Comercial Norte' },
    }),
  ];

  const VIGENTES = 4;

  it('sin contratos: mensaje propio y botón «Nuevo contrato»', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Aún no tienes contratos');
    await pulsar(raiz, 'Nuevo contrato');
    expect(mockPush).toHaveBeenCalledWith('/contrato/ya-vive');
  });

  it('«¿Ya vive alguien ahí?»: uno nuevo, o el arriendo que ya existe', async () => {
    const { raiz } = await montar(<YaVive />);
    expect(textosDe(raiz)).toContain('¿Ya vive alguien ahí?');
    await pulsar(raiz, 'No, voy a hacer el contrato');
    expect(mockPush).toHaveBeenLastCalledWith('/contrato/nuevo');
    await pulsar(raiz, 'Sí, ya le arriendo a alguien');
    expect(mockPush).toHaveBeenLastCalledWith('/contrato/existente');
  });

  it('cargando: esqueleto', async () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await renderizarPantalla(<ContratosTab />);
    expect(
      raiz.root.findAll((n) => n.props.accessibilityRole === 'progressbar').length,
    ).toBeGreaterThan(0);
  });

  it('error: mensaje y Probar otra vez', async () => {
    mockGet.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(
      'Tus datos están guardados. Mira si tienes internet y prueba otra vez.',
    );
    await pulsar(raiz, 'Probar otra vez');
    expect(textosDe(raiz)).toContain('Aún no tienes contratos');
  });

  it('cada persona: su nombre; el lector dice además su unidad; abre el contrato', async () => {
    datos.lista = LISTA;
    const { raiz } = await montar();
    expect(textosDeFila(raiz, 'José Peña')).toEqual(['José Peña']);
    expect(fila(raiz, 'José Peña').props.accessibilityLabel).toBe('José Peña, Apto 302');
    await act(async () => fila(raiz, 'Laura Mejía').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/contrato/[id]', params: { id: 'm' } });
    // La lista no pide el estado de cuenta de cada contrato.
    expect(mockGet.mock.calls.filter((c) => String(c[0]).includes('estado-cuenta'))).toEqual([]);
  });

  it('terminados: solo la mora va en rojo; el canon lo dice el lector; abre el contrato', async () => {
    datos.lista = LISTA;
    const { raiz } = await montar(<Terminados />);
    const colorDetalle = (nombre: string, detalle: string) =>
      StyleSheet.flatten(
        fila(raiz, nombre).findAll(
          (n) => typeof n.type === 'string' && n.props.children === detalle,
        )[0].props.style,
      ).color;
    expect(
      colorDetalle('Marta Ríos', 'Apto 101. Terminó en septiembre de 2027, con saldo vencido'),
    ).toBe(v6.colores.rojo);
    expect(colorDetalle('Comercial Norte', 'Bodega. Cancelado')).toBe(v6.colores.apoyo);
    expect(fila(raiz, 'Marta Ríos').props.accessibilityLabel).toContain('$2.500.000 al mes');
    await act(async () => fila(raiz, 'Marta Ríos').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/contrato/[id]', params: { id: 'v' } });
  });

  it('quien no ha entrado y quien está por empezar lo dicen, también al lector', async () => {
    datos.lista = LISTA;
    const { raiz } = await montar();
    expect(textosDeFila(raiz, 'Andrés Velásquez')).toContain('No ha entrado');
    expect(textosDeFila(raiz, 'Paula Herrera')).toContain('Desde octubre');
    expect(fila(raiz, 'Paula Herrera').props.accessibilityLabel).toBe(
      'Paula Herrera, Apto 601, Desde octubre',
    );
  });

  it('las personas con contrato, al final las que están por empezar; los terminados, en su página', async () => {
    datos.lista = LISTA;
    const { raiz } = await montar();
    expect(enGrupo(raiz, 'personas')).toEqual([
      'José Peña',
      'Laura Mejía',
      'Andrés Velásquez',
      'Paula Herrera',
    ]);
    expect(enGrupo(raiz, 'filas-contratos')).toEqual([]);
    await pulsar(raiz, 'Ver los terminados');
    expect(mockPush).toHaveBeenLastCalledWith('/contratos-terminados');
    const otra = await montar(<Terminados />);
    expect(visibles(otra.raiz)).toEqual(['Marta Ríos', 'Comercial Norte']);
  });

  it('si nadie ha empezado, el título lo dice; sin terminados no hay cómo verlos', async () => {
    datos.lista = [resumen({ id: 'p', estado: 'PROGRAMADO', estado_pago: 'PENDIENTE' })];
    const { raiz } = await montar();
    const textos = textosDe(raiz);
    expect(textos).toContain('Por empezar');
    expect(textos).not.toContain('Activos');
    expect(textos).not.toContain('Ver los terminados');
    const vacia = await montar(<Terminados />);
    expect(textosDe(vacia.raiz)).toContain('No hay contratos terminados');
  });

  it('se ven todos los terminados, sin otro toque', async () => {
    datos.lista = Array.from({ length: 7 }, (_, i) =>
      resumen({
        id: `v${i}`,
        estado: 'VENCIDO',
        inquilino: { id: `q${i}`, nombre: `Persona ${i}` },
      }),
    );
    const { raiz } = await montar(<Terminados />);
    expect(visibles(raiz)).toHaveLength(7);
  });

  it('búsqueda por unidad o inquilino sin tildes; vacío con búsqueda tiene su propio mensaje', async () => {
    datos.lista = LISTA;
    const { raiz } = await montar();
    await buscar(raiz, 'jose pena');
    expect(visibles(raiz)).toEqual(['José Peña']);
    await buscar(raiz, 'LOCAL');
    expect(visibles(raiz)).toEqual(['Laura Mejía']);
    // También encuentra los terminados.
    await buscar(raiz, 'marta');
    expect(visibles(raiz)).toEqual(['Marta Ríos']);
    await buscar(raiz, 'zzz');
    expect(visibles(raiz)).toEqual([]);
    expect(textosDe(raiz).join(' ')).toContain('Nada coincide con «zzz»');
    expect(textosDe(raiz)).not.toContain('Aún no tienes contratos');
  });

  it.each([
    ['EN_MORA', 'Con saldo vencido', ['Laura Mejía', 'Marta Ríos']],
    ['SIN_VINCULAR', 'Aún no han entrado', ['Andrés Velásquez']],
    ['PROGRAMADOS', 'Por empezar', ['Paula Herrera']],
    ['FINALIZADOS', 'Terminados', ['Marta Ríos', 'Comercial Norte']],
  ])(
    'con ?filtro=%s muestra solo esos, y «Ver todos» los devuelve',
    async (filtro, titulo, quienes) => {
      datos.lista = LISTA;
      mockParams = { filtro };
      const { raiz } = await montar();
      expect(textosDe(raiz)).toContain(titulo);
      expect(visibles(raiz)).toEqual(quienes);
      await pulsar(raiz, 'Ver todos los contratos');
      expect(visibles(raiz)).toHaveLength(VIGENTES);
      expect(hayBoton(raiz, 'Ver los terminados')).toBe(true);
    },
  );

  it('un ?filtro desconocido se ignora', async () => {
    datos.lista = LISTA;
    mockParams = { filtro: 'NO_EXISTE' };
    const { raiz } = await montar();
    expect(visibles(raiz)).toHaveLength(VIGENTES);
  });

  it('ningún contrato en el grupo del enlace: mensaje distinto de "no tienes contratos"', async () => {
    datos.lista = [resumen({ id: 'a' })];
    mockParams = { filtro: 'FINALIZADOS' };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('No hay contratos terminados.');
    expect(textosDe(raiz)).not.toContain('Aún no tienes contratos');
  });

  it('arrastrar para refrescar vuelve a pedir la lista', async () => {
    const { raiz } = await montar();
    const antes = mockGet.mock.calls.length;
    const control = raiz.root.findByType(ScrollView).props.refreshControl;
    expect(control.type).toBe(RefreshControl);
    await act(async () => {
      await control.props.onRefresh();
    });
    expect(mockGet.mock.calls.length).toBeGreaterThan(antes);
  });
});

describe('Detalle del contrato (R2-B)', () => {
  beforeEach(() => fijarReloj());
  afterEach(() => restaurarReloj());
  const montar = async (pantalla = <Detalle />) => {
    const r = await renderizarPantalla(pantalla);
    await esperar();
    return r;
  };

  // Cuánto paga, qué día y las fechas se leen en «Leer o enviar» (pruebas de Documentos, más abajo).
  it('activo: de quién y hasta cuándo; la barra del plazo está en Cambiar o terminar', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Contrato de Camilo',
        'Hasta septiembre de 2027',
        'Camilo todavía no ha entrado',
      ]),
    );
    expect(raiz.root.findAll((n) => n.props.testID === 'plazo-contrato')).toHaveLength(0);
    const cambiar = await montar(<Cambiar />);
    expect(textosDe(cambiar.raiz)).toEqual(
      expect.arrayContaining([
        'Contrato de Camilo, Apto 302',
        // Hoy (simulado) es 02/10/2026 y termina el 30/09/2027.
        'Faltan 11 meses',
        '1 de octubre de 2026',
        '30 de septiembre de 2027',
      ]),
    );
    expect(cambiar.raiz.root.findAll((n) => n.props.testID === 'marca-hoy').length).toBeGreaterThan(
      0,
    );
  });

  it('uno terminado que quedó debiendo lo dice en «Pagos y recibos»; del de hoy lo dice la unidad', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [periodo('2026-08-01', 'PARCIAL'), periodo('2026-09-01', 'VENCIDO')],
    };
    datos.detalle = { ...DETALLE, estado: 'VENCIDO' };
    let { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Debe 2 meses');
    datos.detalle = DETALLE;
    mockGet.mockClear();
    ({ raiz } = await montar());
    expect(textosDe(raiz).join('|')).not.toMatch(/Debe \d/);
    expect(mockGet).not.toHaveBeenCalledWith('/contratos/c1/estado-cuenta');
  });

  it('por empezar: desde cuándo, y sin plazo corriendo', async () => {
    datos.detalle = { ...DETALLE, estado: 'PROGRAMADO', estado_pago: 'PENDIENTE' };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Desde octubre de 2026');
    const cambiar = await montar(<Cambiar />);
    expect(textosDe(cambiar.raiz)).toEqual(
      expect.arrayContaining(['El 1 de octubre de 2026', 'El 30 de septiembre de 2027']),
    );
    expect(cambiar.raiz.root.findAll((n) => n.props.testID === 'plazo-contrato')).toHaveLength(0);
  });

  it.each([
    ['VENCIDO', 'Contrato terminado'],
    ['TERMINADO_ANTICIPADAMENTE', 'Contrato terminado antes'],
    ['CANCELADO', 'Contrato cancelado'],
  ] as const)('%s: lo dice y ya no ofrece cambios, pero sí sus papeles', async (estado, titulo) => {
    datos.detalle = { ...DETALLE, estado, vinculado: true };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(expect.arrayContaining([titulo, 'Camilo Pardo, Apto 302']));
    expect(hayBoton(raiz, 'Leer o enviar')).toBe(true);
    expect(hayBoton(raiz, 'Pagos y recibos')).toBe(true);
    expect(hayBoton(raiz, 'Papeles')).toBe(true);
    expect(hayBoton(raiz, 'Cambiar o terminar')).toBe(false);
    await pulsar(raiz, 'Historia del arriendo');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/historia',
      params: { id: 'c1' },
    });
    const papeles = await montar(<Papeles />);
    expect(hayBoton(papeles.raiz, 'Paz y salvo')).toBe(estado !== 'CANCELADO');
    const cambiar = await montar(<Cambiar />);
    expect(hayBoton(cambiar.raiz, 'Subir el arriendo')).toBe(false);
  });

  it('«Volver» vuelve', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  // Llamar y escribir a quien vive ahí está en su unidad (ea1cLugar y unidadArrendador) y en Pagos de esa persona.
  it('mientras no entra, su código está arriba; si ya entró, no', async () => {
    const { raiz } = await montar();
    await act(async () =>
      raiz.root.find((n) => n.props.testID === 'sin-entrar' && !!n.props.onPress).props.onPress(),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/acceso',
      params: { id: 'c1' },
    });
    datos.detalle = {
      ...DETALLE,
      codigo_acceso: { codigo: 'RC-AB3D-9KPX', expira_en: '2026-10-01T12:00:00.000Z' },
    };
    const vencido = await montar();
    expect(textosDe(vencido.raiz)).toEqual(
      expect.arrayContaining(['Hazle otro código', 'El de Camilo se venció']),
    );
    datos.detalle = { ...DETALLE, vinculado: true };
    const dentro = await montar();
    expect(textosDe(dentro.raiz).join('|')).not.toMatch(/código|no ha entrado/);
  });

  it('cuatro puertas, siempre en el mismo orden, y cada una lleva a su pantalla', async () => {
    const { raiz } = await montar();
    for (const [etiqueta, pathname] of [
      ['Leer o enviar', '/contrato/[id]/documentos'],
      ['Cambiar o terminar', '/contrato/[id]/cambiar'],
      ['Fotos de entrega', '/contrato/[id]/inventario'],
      ['Papeles', '/contrato/[id]/papeles'],
    ] as const) {
      await act(async () => botonDe(raiz, etiqueta).props.onPress());
      expect(mockPush).toHaveBeenLastCalledWith({ pathname, params: { id: 'c1' } });
    }
  });

  it('Papeles: paz y salvo, la hoja para la empresa (solo vivienda) y el código', async () => {
    const { raiz } = await montar(<Papeles />);
    expect(textosDe(raiz)).toContain('Del contrato de Camilo');
    for (const [etiqueta, pathname] of [
      ['Paz y salvo', '/contrato/[id]/paz-y-salvo'],
      ['Hoja para la empresa', '/contrato/[id]/hoja-empresa'],
      ['Su código para entrar', '/contrato/[id]/acceso'],
    ] as const) {
      await act(async () => botonDe(raiz, etiqueta).props.onPress());
      expect(mockPush).toHaveBeenLastCalledWith({ pathname, params: { id: 'c1' } });
    }
    datos.detalle = { ...DETALLE, tipo_plantilla: 'LOCAL_COMERCIAL' };
    const local = await montar(<Papeles />);
    expect(hayBoton(local.raiz, 'Paz y salvo')).toBe(true);
    expect(hayBoton(local.raiz, 'Hoja para la empresa')).toBe(false);
  });

  it('aviso de no renovación y terminación anticipada: solo información, sin acciones de aviso ni de terminación', async () => {
    datos.detalle = {
      ...DETALLE,
      aviso_no_renovacion: {
        estado: 'DADO',
        dado_por: 'INQUILINO',
        dado_en: '2026-12-01T10:00:00.000Z',
        motivo: 'Me mudo',
      },
      terminacion_anticipada: {
        estado: 'SOLICITADA',
        solicitada_por: 'ARRENDADOR',
        solicitada_en: '2026-12-02T10:00:00.000Z',
        motivo: 'Venta',
        fecha_efectiva: '2027-01-31T00:00:00.000Z',
      },
    };
    const { raiz } = await montar();
    const cambiar = (await montar(<Cambiar />)).raiz;
    const formas = (await montar(<ComoTermina />)).raiz;
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Aviso de no renovación dado por el inquilino el 01/12/2026');
    expect(todo).toContain('Me mudo');
    expect(todo).toContain('Terminación anticipada solicitada por el arrendador');
    expect(todo).toContain('31/01/2027');
    for (const accion of [
      'Cancelar el aviso de no renovar',
      'Terminarlo',
      'No renovar',
      'Aceptar',
      'De común acuerdo',
    ]) {
      expect([raiz, cambiar, formas].some((r) => hayBoton(r, accion))).toBe(false);
    }
  });

  describe('Cambiar o terminar: puertas según la disponibilidad existente', () => {
    const PUERTAS = ['Subir el arriendo', 'Alargarlo', 'Corregir un dato', 'Terminarlo'];
    const puertas = async (detalle: ContratoDetalle) => {
      datos.detalle = detalle;
      const { raiz } = await montar(<Cambiar />);
      return PUERTAS.filter((t) => hayBoton(raiz, t));
    };
    const conAviso = (extra: Partial<ContratoDetalle>): ContratoDetalle => ({
      ...DETALLE,
      aviso_no_renovacion: {
        estado: 'NINGUNO',
        dado_por: null,
        dado_en: null,
        motivo: null,
        puede_dar: true,
        puede_cancelar: false,
      },
      ...extra,
    });

    it('activo vinculado: incremento, prórroga y terminarlo (sin corregir)', async () => {
      expect(await puertas(conAviso({ vinculado: true, codigo_acceso: null }))).toEqual([
        'Subir el arriendo',
        'Alargarlo',
        'Terminarlo',
      ]);
    });

    it('activo sin vincular: además, corregir un dato', async () => {
      expect(await puertas(conAviso({}))).toEqual(PUERTAS);
    });

    it('«¿Cómo termina?»: de común acuerdo o no renovar, cada una con su explicación', async () => {
      datos.detalle = conAviso({});
      const { raiz } = await montar(<ComoTermina />);
      expect(textosDe(raiz)).toEqual(
        expect.arrayContaining([
          'Los dos aceptan la fecha',
          'Va hasta septiembre de 2027 y termina',
        ]),
      );
      await pulsar(raiz, 'De común acuerdo');
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: '/contrato/[id]/terminacion',
        params: { id: 'c1' },
      });
      await pulsar(raiz, 'No renovar');
      expect(mockPush).toHaveBeenLastCalledWith({
        pathname: '/contrato/[id]/aviso',
        params: { id: 'c1' },
      });
      datos.detalle = conAviso({ estado: 'VENCIDO' });
      const cerrado = await montar(<ComoTermina />);
      expect(hayBoton(cerrado.raiz, 'De común acuerdo')).toBe(false);
    });

    it('programado: corregir, y cancelar el contrato programado con la casilla', async () => {
      datos.detalle = { ...DETALLE, estado: 'PROGRAMADO' };
      const { raiz } = await montar(<Cambiar />);
      expect(PUERTAS.filter((t) => hayBoton(raiz, t))).toEqual(['Corregir un dato']);
      // Un toque no cancela: hace falta marcar la casilla.
      await pulsar(raiz, 'Cancelar el contrato');
      expect(botonDe(raiz, 'Cancelar este contrato').props.accessibilityState.disabled).toBe(true);
      await pulsar(raiz, 'Cancelar este contrato');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('cerrado: ninguna puerta', async () => {
      expect(await puertas({ ...DETALLE, estado: 'VENCIDO' })).toEqual([]);
      const { raiz } = await montar();
      expect(hayBoton(raiz, 'Cambiar o terminar')).toBe(false);
    });
  });

  it('404: "Contrato no encontrado" con botón para volver', async () => {
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/contratos/c1') {
        throw new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' });
      }
      return [];
    });
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Contrato no encontrado');
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  it('sin conexión: mensaje y Probar otra vez', async () => {
    mockGet.mockImplementationOnce(async () => {
      throw new ErrorSinConexion();
    });
    const { raiz } = await montar();
    await pulsar(raiz, 'Probar otra vez');
    expect(textosDe(raiz)).toContain('Contrato de Camilo');
  });
});

// R2-B: la sección de documentos pasó a su propia pantalla (contrato/[id]/documentos): mismas pruebas.
describe('Documentos del contrato (pantalla)', () => {
  const montar = async () => {
    const r = await renderizarPantalla(<Documentos />);
    await esperar();
    return r;
  };

  /** Una cláusula del contrato en papel, como se lee. */
  const clausula = (raiz: Raiz, nombre: string) =>
    raiz.root
      .findAll((n) => typeof n.type === 'string' && n.props.testID === 'clausula')
      .map((n) =>
        n
          .findAll((h) => typeof h.type === 'string' && typeof h.props.children === 'string')
          .map((h) => h.props.children as string),
      )
      .find((t) => t[0] === nombre)?.[1];

  // Estos datos estaban en el detalle del contrato; en la v6 se leen aquí.
  it('el contrato en papel: partes, arriendo, cómo se paga y duración; vivienda sin depósito', async () => {
    datos.detalle = { ...DETALLE, deposito_centavos: 500_000_000 };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Contrato de arrendamiento de vivienda urbana');
    expect(clausula(raiz, 'Arrendatario')).toBe(
      'Camilo Pardo, con cédula 1020304050, celular 3001234567.',
    );
    expect(clausula(raiz, 'Arriendo')).toBe('$2.500.000 cada mes, a más tardar el día 5.');
    expect(clausula(raiz, 'Cómo se paga')).toContain('Cuenta de ahorros 123');
    expect(clausula(raiz, 'Duración')).toBe(
      'Del 1 de octubre de 2026 al 30 de septiembre de 2027.',
    );
    expect(clausula(raiz, 'Última subida')).toBe('Aún no ha tenido.');
    expect(clausula(raiz, 'Depósito')).toBeUndefined();
  });

  it('local o parqueadero: muestra el depósito; el correo solo si el servidor lo envía', async () => {
    datos.detalle = {
      ...DETALLE,
      tipo_plantilla: 'LOCAL_COMERCIAL',
      deposito_centavos: 500_000_000,
      inquilino: { ...DETALLE.inquilino, correo: 'camilo@x.co' },
    };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Contrato de arrendamiento de local comercial');
    expect(clausula(raiz, 'Depósito')).toBe('$5.000.000.');
    expect(clausula(raiz, 'Arrendatario')).toContain('correo camilo@x.co');
  });

  it('historial de subidas en solo lectura', async () => {
    datos.detalle = {
      ...DETALLE,
      incrementos_ipc: [
        {
          id: 'i1',
          fecha_aplicacion: '2027-10-01T00:00:00.000Z',
          canon_anterior_centavos: 250_000_000,
          canon_nuevo_centavos: 260_000_000,
          porcentaje_ipc_aplicado: '4',
        },
      ],
    };
    const { raiz } = await montar();
    expect(clausula(raiz, 'Última subida')).toBe(
      'De $2.500.000 a $2.600.000 desde el 1 de octubre de 2027 (4 %).',
    );
  });

  it('lista las versiones con tipo legible, versión y fecha', async () => {
    datos.docs = [
      DOC,
      {
        ...DOC,
        id: 'd2',
        tipo: 'OTROSI_INCREMENTO',
        version: 2,
        generado_en: '2027-10-01T15:00:00.000Z',
      },
    ];
    const { raiz } = await montar();
    const textos = textosDe(raiz);
    // El vigente es el que se ve en papel; los demás, en la lista.
    expect(textos).toContain('Versión del 1 de octubre de 2026');
    expect(textos).toContain('Otrosí por incremento');
    expect(textos).toContain('Versión 2, 1 de octubre de 2027');
  });

  it('"Ver o enviar el PDF": pide la lista fresca, descarga al caché y abre el selector; funciona dos veces', async () => {
    const { raiz } = await montar();
    const pedidos = () =>
      mockGet.mock.calls.filter((c) => c[0] === '/contratos/c1/documentos').length;
    const antes = pedidos();

    await pulsar(raiz, 'Ver o enviar el PDF');
    expect(pedidos()).toBe(antes + 1);
    expect(mockDescargar).toHaveBeenCalledWith(
      'https://b.test/s/doc1.pdf?token=SECRETO1',
      'file:///cache/contrato-c1-v1.pdf',
    );
    expect(mockCompartir).toHaveBeenCalledWith(
      'file:///cache/contrato-c1-v1.pdf',
      expect.objectContaining({ mimeType: 'application/pdf' }),
    );

    // Segunda vez: la URL firmada nueva viene de otra lista fresca.
    datos.docs = [{ ...DOC, url_firmada: 'https://b.test/s/doc1.pdf?token=SECRETO2' }];
    await pulsar(raiz, 'Ver o enviar el PDF');
    expect(mockDescargar).toHaveBeenCalledTimes(2);
    expect(mockDescargar.mock.calls[1][0]).toContain('SECRETO2');
    expect(mockCompartir).toHaveBeenCalledTimes(2);
  });

  it('el archivo descargado se borra del caché después de compartirlo', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Ver o enviar el PDF');
    expect(mockBorrar).toHaveBeenCalledWith('file:///cache/contrato-c1-v1.pdf', {
      idempotent: true,
    });
  });

  it('doble toque: una sola descarga', async () => {
    let terminar!: (v: unknown) => void;
    mockDescargar.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await montar();
    await pulsar(raiz, 'Ver o enviar el PDF');
    const boton = raiz.root.find(
      (n) => n.props.accessibilityRole === 'button' && n.props.accessibilityState?.busy === true,
    );
    await act(async () => boton.props.onPress());
    await act(async () => boton.props.onPress());
    expect(mockDescargar).toHaveBeenCalledTimes(1);
    await act(async () => terminar({ status: 200, uri: 'file:///cache/contrato-c1-v1.pdf' }));
    await esperar();
  });

  it('sin url_firmada: "Archivo no disponible", sin romper la pantalla', async () => {
    datos.docs = [{ ...DOC, url_firmada: null }];
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Archivo no disponible');
    expect(hayBoton(raiz, 'Ver o enviar el PDF')).toBe(false);
    // La pantalla sigue en pie (antes se comprobaba con el nombre del inquilino del detalle).
    expect(textosDe(raiz)).toContain('Contrato de arrendamiento de vivienda urbana');
  });

  it('la lista fresca trae el archivo sin URL: avisa "Archivo no disponible"', async () => {
    const { raiz } = await montar();
    datos.docs = [{ ...DOC, url_firmada: null }];
    await pulsar(raiz, 'Ver o enviar el PDF');
    expect(mockDescargar).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('Archivo no disponible');
  });

  it('si falla la descarga: mensaje claro (sin URL) y Reintentar', async () => {
    mockDescargar.mockRejectedValueOnce(
      new Error('fallo https://b.test/s/doc1.pdf?token=SECRETO1'),
    );
    const { raiz } = await montar();
    await pulsar(raiz, 'Ver o enviar el PDF');
    const textos = textosDe(raiz);
    expect(textos).toContain('No pudimos descargar el documento. Inténtalo de nuevo.');
    expect(textos.join('|')).not.toMatch(/SECRETO|b\.test/);
    await pulsar(raiz, 'Reintentar');
    expect(mockCompartir).toHaveBeenCalledTimes(1);
  });

  it('un estado HTTP de error al descargar también es un fallo', async () => {
    mockDescargar.mockResolvedValueOnce({ status: 403, uri: 'file:///cache/x.pdf' });
    const { raiz } = await montar();
    await pulsar(raiz, 'Ver o enviar el PDF');
    expect(textosDe(raiz)).toContain('No pudimos descargar el documento. Inténtalo de nuevo.');
    expect(mockCompartir).not.toHaveBeenCalled();
  });

  it('nada sensible en los logs (URL firmada, código, cédula)', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    const { raiz } = await montar();
    await pulsar(raiz, 'Ver o enviar el PDF');
    const impreso = JSON.stringify(espias.flatMap((e) => e.mock.calls));
    expect(impreso).not.toMatch(/SECRETO|RC-AB3D|1020304050/);
  });
});

// R2-B: el código de acceso pasó a su propia pantalla (contrato/[id]/acceso): mismas pruebas.
describe('Código de acceso (pantalla)', () => {
  const montar = async () => {
    const r = await renderizarPantalla(<Acceso />);
    await esperar();
    return r;
  };

  it('sin vincular y vigente: texto, QR solo con el código, copiar y compartir', async () => {
    const compartir = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('RC-AB3D-9KPX');
    expect(qr(raiz).props.value).toBe('RC-AB3D-9KPX');
    await pulsar(raiz, 'Copiar');
    expect(mockCopiar).toHaveBeenCalledWith('RC-AB3D-9KPX');
    expect(textosDe(raiz)).toContain('Copiado');
    await pulsar(raiz, 'Enviar por WhatsApp');
    expect(compartir.mock.calls[0][0].message).toContain('Hola Camilo Pardo');
    expect(compartir.mock.calls[0][0].message).toContain('RC-AB3D-9KPX');
  });

  it('vinculado: sin código ni QR, con la explicación', async () => {
    datos.detalle = { ...DETALLE, vinculado: true, codigo_acceso: null };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Camilo ya entró');
    expect(qr(raiz)).toBeUndefined();
    expect(hayBoton(raiz, 'Nuevo')).toBe(false);
    expect(hayBoton(raiz, 'Crear un código nuevo')).toBe(false);
  });

  it('vinculado aunque el servidor aún mande el código: no se muestra', async () => {
    datos.detalle = { ...DETALLE, vinculado: true };
    const { raiz } = await montar();
    expect(textosDe(raiz).join('|')).not.toContain('RC-AB3D-9KPX');
    expect(qr(raiz)).toBeUndefined();
  });

  it('expirado: lo dice y ofrece regenerar (sin QR)', async () => {
    datos.detalle = {
      ...DETALLE,
      codigo_acceso: { codigo: 'RC-AB3D-9KPX', expira_en: '2020-01-01T00:00:00.000Z' },
    };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Este código expiró.');
    expect(qr(raiz)).toBeUndefined();
    expect(hayBoton(raiz, 'Crear un código nuevo')).toBe(true);
    expect(hayBoton(raiz, 'Enviar por WhatsApp')).toBe(false);
  });

  it('regenerar pide confirmación, cambia el código mostrado y el doble toque no lo repite', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    let terminar!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await montar();

    await pulsar(raiz, 'Nuevo');
    expect(alerta.mock.calls[0][0]).toBe('Crear un código nuevo');
    expect(alerta.mock.calls[0][1]).toBe('El código anterior dejará de servir.');
    expect(mockPost).not.toHaveBeenCalled();

    const confirmar = alerta.mock.calls[0][2]?.[1];
    await act(async () => confirmar?.onPress?.());
    await act(async () => confirmar?.onPress?.());
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/contratos/c1/regenerar-codigo');

    await act(async () =>
      terminar({ codigo: 'RC-ZZZZ-2222', expira_en: '2099-11-01T12:00:00.000Z' }),
    );
    await esperar();
    expect(textosDe(raiz)).toContain('RC-ZZZZ-2222');
    expect(textosDe(raiz).join('|')).not.toContain('RC-AB3D-9KPX');
    expect(qr(raiz).props.value).toBe('RC-ZZZZ-2222');
  });

  it('cancelar la confirmación no regenera', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz } = await montar();
    await pulsar(raiz, 'Nuevo');
    expect(alerta.mock.calls[0][2]?.[0].text).toBe('Cancelar');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('si regenerar falla: mensaje en español, sin el código', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockPost.mockRejectedValue(
      new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'RC-AB3D-9KPX no' }),
    );
    const { raiz } = await montar();
    await pulsar(raiz, 'Nuevo');
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await esperar();
    expect(textosDe(raiz)).toContain(
      'No encontrado. Puede que ya no exista o que no tengas acceso.',
    );
    expect(textosDe(raiz)).toContain('RC-AB3D-9KPX');
  });
});

// ---------------------------------------------------------------------------------------------
// P1-A2: desde un contrato con mora se llega al recordatorio de cobro (la pantalla Cobrar).

describe('Llamar y escribir desde el contrato', () => {
  const montar = async () => {
    const r = await renderizarPantalla(<Detalle />);
    await esperar();
    return r;
  };

  beforeEach(() => {
    fijarReloj(); // viernes 2 de octubre de 2026, 12:00 en Bogotá
    (SecureStore as unknown as { __datos: Map<string, string> }).__datos.clear();
    reiniciarRegistroEnMemoria();
    // Linking.openURL ya es un doble de jest-expo: se vacía para no arrastrar llamadas de otras pruebas.
    jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => restaurarReloj());

  // El mensaje, el horario, «una vez al día» y el número válido se prueban en cobrarArrendador y recordatorioCobro:
  // desde el contrato solo se llega a Cobrar. El de hoy se cobra desde su unidad y desde Pagos: aquí, solo uno terminado.
  it('un contrato terminado con deuda también se puede cobrar', async () => {
    datos.detalle = { ...DETALLE, estado: 'VENCIDO' };
    datos.cuenta = { estadoPago: 'en_mora', periodos: [periodo('2026-09-01', 'VENCIDO')] };
    const { raiz } = await montar();
    await pulsar(raiz, 'Escribir');
    expect(mockPush).toHaveBeenLastCalledWith(rutaCobrar('c1'));
  });

  it.each([
    ['vigente que debe', 'ACTIVO', [periodo('2026-09-01', 'VENCIDO')]],
    ['terminado y al día', 'VENCIDO', [periodo('2026-09-01', 'PAGADO')]],
    ['terminado, con un pago en revisión', 'VENCIDO', [periodo('2026-09-01', 'EN_REVISION')]],
    ['terminado, si el estado de cuenta no carga', 'VENCIDO', null],
  ] as const)('%s: aquí no se ofrece cobrarle', async (_, estado, periodos) => {
    datos.detalle = { ...DETALLE, estado };
    datos.cuenta = periodos ? { estadoPago: 'al_dia', periodos: [...periodos] } : null;
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Escribir')).toBe(false);
    expect(hayBoton(raiz, 'Pagos y recibos')).toBe(estado !== 'ACTIVO');
  });

  it('sin teléfono válido no se ofrece escribir ni llamar', async () => {
    datos.detalle = {
      ...DETALLE,
      estado: 'VENCIDO',
      inquilino: { ...DETALLE.inquilino, telefono: '' },
    };
    datos.cuenta = { estadoPago: 'en_mora', periodos: [periodo('2026-09-01', 'VENCIDO')] };
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Escribir')).toBe(false);
    expect(hayBoton(raiz, 'Llamar')).toBe(false);
  });
});

const SESION_BORRADOR: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta', correo: 'm@x.co' },
};

describe('Pestaña Contratos: borrador (RD5-5)', () => {
  const llavero = (SecureStore as unknown as { __datos: Map<string, string> }).__datos;
  const guardarBorradorEnLlavero = (paso: number) =>
    llavero.set(
      'borrador_contrato_v1',
      JSON.stringify({
        version: 1,
        arrendadorId: 'a1',
        paso,
        datos: { ...borradorInicial('2026-10-02'), inmuebleId: 'i1', unidadId: 'u1' },
        canonEditado: false,
        inicioManual: false,
      }),
    );
  const montar = async () => {
    const base = mockGet.getMockImplementation() as (ruta: string) => Promise<unknown>;
    mockGet.mockImplementation(async (ruta: string) =>
      ruta === '/inmuebles'
        ? [inmuebleEjemplo({ unidades: [unidadEjemplo({ id: 'u1', nombre: 'Apto 302' })] })]
        : base(ruta),
    );
    const r = await renderizarPantalla(<ContratosTab />, SESION_BORRADOR);
    await esperar();
    return r;
  };

  afterEach(() => llavero.clear());

  it('tira «Tienes uno a medias», con el paso, arriba de la lista; retoma sin preguntar', async () => {
    guardarBorradorEnLlavero(2);
    datos.lista = [resumen({ id: 'a', vinculado: true })];
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Seguir en el paso 3');
    await pulsar(raiz, 'Tienes uno a medias');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/nuevo',
      params: { continuar: '1' },
    });
  });

  it('también sin ningún contrato; sin borrador no hay fila', async () => {
    guardarBorradorEnLlavero(0);
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Seguir en el paso 1');
    expect(textosDe(raiz)).toContain('Aún no tienes contratos');
    llavero.clear();
    const otro = await montar();
    expect(textosDe(otro.raiz).join('|')).not.toContain('Tienes uno a medias');
  });
});
