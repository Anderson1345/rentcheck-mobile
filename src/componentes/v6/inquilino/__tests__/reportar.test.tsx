// «Envía el comprobante» (v6, pantallas 70 a 72): el mes y la foto, «Llenar los datos con IA» según la preferencia, el
// lector automático, el PDF a mano y el final «Listo, ya lo enviaste». Reloj fijo: 2 de octubre de 2026.
import * as SecureStore from 'expo-secure-store';
import { StyleSheet } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import ReportarPago from '../../../../../app/(inquilino)/reportar-pago';
import MasInquilino from '../../../../../app/(inquilino)/(pestanas)/mas';
import { SelectorComprobante } from '../../../pagos/SelectorComprobante';
import { ContratoSeleccionadoProvider } from '../../../../inquilino/ContratoSeleccionado';
import { CLAVE_LECTOR_IA } from '../../../../preferencias/lectorIa';
import { crearToken } from '../../../../pruebas/crearToken';
import { campoDe, escribirEn, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import type { DatosSesion } from '../../../../sesion/tipos';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockSubir = jest.fn();
const mockElegirFoto = jest.fn();
const mockDocumento = jest.fn();
const mockDismissTo = jest.fn();
const mockIa = jest.fn();

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissTo: mockDismissTo,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ contratoId: 'c1', periodo: '2026-10-01' }),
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
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('expo-secure-store', () => {
  const llavero = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (clave: string) => llavero.get(clave) ?? null),
    setItemAsync: jest.fn(async (clave: string, valor: string) => void llavero.set(clave, valor)),
    deleteItemAsync: jest.fn(async (clave: string) => void llavero.delete(clave)),
  };
});
jest.mock('../../../../api/auth', () => ({
  ...jest.requireActual('../../../../api/auth'),
  obtenerCapacidades: () => mockIa(),
}));
jest.mock('../../../../api/cliente', () => ({
  ...jest.requireActual('../../../../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));
jest.mock('../../../../utilidades/foto', () => ({
  ...jest.requireActual('../../../../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegirFoto(...a),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...a: unknown[]) => mockDocumento(...a),
}));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: {
    manipulate: () => ({
      resize: jest.fn().mockReturnThis(),
      renderAsync: async () => ({
        width: 800,
        height: 600,
        saveAsync: async () => ({ uri: 'file:///cache/foto.jpg', width: 800, height: 600 }),
      }),
    }),
  },
  SaveFormat: { JPEG: 'jpeg' },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};
const periodo = (mes: string, estado: string) => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 150_000_000,
  estado,
  montoAprobadoCentavos: 0,
});
const RUTAS: Record<string, unknown> = {
  '/inquilino/contratos': [
    {
      id: 'c1',
      estado: 'ACTIVO',
      fecha_inicio: '2026-01-01T00:00:00.000Z',
      fecha_fin: '2027-12-31T00:00:00.000Z',
      unidad: { nombre: 'Apto 302', tipo: 'APARTAMENTO' },
      inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
      estado_pago: 'pendiente',
    },
  ],
  '/inquilino/contratos/c1': {
    contratoId: 'c1',
    arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: '@marta.rios' },
  },
  '/inquilino/contratos/c1/estado-cuenta': {
    estadoPago: 'pendiente',
    periodos: [periodo('2026-10', 'PENDIENTE'), periodo('2026-11', 'PENDIENTE')],
  },
};
const lectura = (monto: number) => ({
  lectura: {
    monto_centavos: monto,
    fecha: '2026-10-01',
    medio: 'NEQUI',
    numero_aprobacion: null,
    referencia: null,
    legible: true,
  },
  esperado: { periodo: '2026-10-01', monto_centavos: 150_000_000, referencia: 'REF', fecha: null },
  reportado: { monto_centavos: 150_000_000, fecha: '2026-10-02' },
  comparacion: { monto: 'DIFIERE', fecha: 'DIFIERE', referencia: 'SIN_DATO' },
  semaforo: 'AMARILLO',
  motivos: ['MONTO_NO_COINCIDE'],
  desde_cache: false,
});

let respuestaLectura: () => Promise<unknown>;
let respuestaPago: () => Promise<unknown>;
const llamadasA = (ruta: string) => mockSubir.mock.calls.filter(([r]) => r === ruta);

beforeEach(async () => {
  fijarReloj();
  await SecureStore.deleteItemAsync(CLAVE_LECTOR_IA);
  for (const m of [mockGet, mockSubir, mockElegirFoto, mockDocumento, mockDismissTo, mockIa])
    m.mockReset();
  mockIa.mockResolvedValue({ ia: { activa: true } });
  mockGet.mockImplementation(async (url: string) => {
    if (url in RUTAS) return RUTAS[url];
    throw new Error(`Ruta: ${url}`);
  });
  respuestaLectura = async () => lectura(150_000_000);
  respuestaPago = async () => ({ id: 'nuevo' });
  mockSubir.mockImplementation((ruta: string) =>
    ruta === '/pagos/leer-comprobante' ? respuestaLectura() : respuestaPago(),
  );
  mockElegirFoto.mockResolvedValue({
    tipo: 'elegida',
    archivo: { uri: 'file:///cache/o.jpg', name: 'o.jpg', type: 'image/jpeg' },
  });
  mockDocumento.mockResolvedValue({
    canceled: false,
    assets: [{ name: 'recibo.pdf', size: 1000, uri: 'file:///cache/r.pdf', mimeType: 'application/pdf' }],
  });
});
afterEach(() => restaurarReloj());

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 15));
  });
const montar = async (pantalla = <ReportarPago />) => {
  const { raiz } = await renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
  await esperar();
  return raiz;
};
const montarSelector = () =>
  montar(
    <SelectorComprobante
      valor={{ uri: 'file:///cache/f.jpg', name: 'f.jpg', type: 'image/jpeg', nombreVisible: 'f.jpg' }}
      onCambio={() => undefined}
    />,
  );
const todo = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const botones = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === etiqueta ||
        n.findAll((h) => h.props.children === etiqueta).length > 0),
  );
const pulsar = async (raiz: ReactTestRenderer, etiqueta: string) => {
  await act(async () => botones(raiz, etiqueta)[0].props.onPress());
  await esperar();
};
const conIa = (raiz: ReactTestRenderer) =>
  raiz.root.findAll(
    (n) =>
      n.props.accessibilityRole === 'switch' &&
      n.props.accessibilityLabel === 'Llenar los datos con IA' &&
      typeof n.props.onPress === 'function',
  )[0];
const monto = (raiz: ReactTestRenderer) => campoDe(raiz, 'Cuánto pagaste')?.props.value;

describe('Reportar pago: el mes, la foto y la IA', () => {
  it('dice de qué mes es y para quién, en el primer paso y en los datos', async () => {
    const raiz = await montar();
    expect(todo(raiz)).toContain('Para Marta, Apto 302');
    expect(todo(raiz)).toContain('Octubre: $1.500.000');
    expect(todo(raiz)).toContain('Se paga el 5 de octubre.');
    await pulsar(raiz, 'Elegir foto');
    expect(todo(raiz)).toContain('Es el arriendo de octubre');
    expect(todo(raiz)).toContain('Enviar a Marta');
  });

  it('cambiar el mes cambia lo que se propone', async () => {
    const raiz = await montar();
    await pulsar(raiz, 'Noviembre de 2026');
    expect(todo(raiz)).toContain('Noviembre: $1.500.000');
    expect(todo(raiz)).toContain('Por adelantado, se paga el 5 de noviembre.');
    await pulsar(raiz, 'Subir PDF');
    expect(todo(raiz)).toContain('Es el arriendo de noviembre');
  });

  it('sin preferencia guardada arranca encendida y la foto va a la IA una sola vez', async () => {
    const raiz = await montar();
    expect(conIa(raiz).props.accessibilityState.checked).toBe(true);
    expect(todo(raiz)).toContain('La foto se envía a un servicio de IA para leerla. No se guarda.');
    await pulsar(raiz, 'Elegir foto');
    await esperar();
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(1);
    expect(todo(raiz)).toContain('¿Está bien así?');
  });

  it('con la preferencia en «no» arranca apagada y la foto no pasa por la IA', async () => {
    await SecureStore.setItemAsync(CLAVE_LECTOR_IA, 'no');
    const raiz = await montar();
    expect(conIa(raiz).props.accessibilityState.checked).toBe(false);
    await pulsar(raiz, 'Elegir foto');
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(0);
    expect(todo(raiz)).toContain('Escribe los datos del pago');
    expect(monto(raiz)).toBe('1.500.000');
  });

  it('apagarla en esta pantalla tampoco envía la foto a la IA', async () => {
    const raiz = await montar();
    await act(async () => conIa(raiz).props.onPress());
    await pulsar(raiz, 'Elegir foto');
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(0);
  });

  it('un PDF va a mano', async () => {
    const raiz = await montar();
    await pulsar(raiz, 'Subir PDF');
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(0);
    expect(todo(raiz)).toContain('Escribe los datos del pago');
    expect(todo(raiz)).toContain('recibo.pdf');
    expect(monto(raiz)).toBe('1.500.000');
  });
});

describe('Reportar pago: lectura y datos', () => {
  it('mientras lee ofrece escribir a mano, y una respuesta tardía no toca los campos', async () => {
    let resolver: (v: unknown) => void = () => undefined;
    respuestaLectura = () => new Promise((r) => (resolver = r));
    const raiz = await montar();
    await pulsar(raiz, 'Elegir foto');
    expect(todo(raiz)).toContain('Leyendo tu comprobante…');
    expect(campoDe(raiz, 'Cuánto pagaste')).toBeUndefined();
    await pulsar(raiz, 'Prefiero escribirlos yo');
    await act(async () => resolver(lectura(140_000_000)));
    await esperar();
    expect(monto(raiz)).toBe('1.500.000');
    expect(todo(raiz)).toContain('Escribe los datos del pago');
    expect(llamadasA('/pagos')).toHaveLength(0);
  });

  it('prellena monto y fecha, editables, y compara con una frase', async () => {
    respuestaLectura = async () => lectura(140_000_000);
    const raiz = await montar();
    await pulsar(raiz, 'Elegir foto');
    expect(monto(raiz)).toBe('1.400.000');
    expect(todo(raiz)).toContain('1 de octubre de 2026');
    expect(todo(raiz)).toContain('Son $100.000 menos de lo que falta.');
    expect(todo(raiz)).not.toMatch(/✓|destinatario|A quién le pagaste|Nota para/);
    await escribirEn(raiz, 'Cuánto pagaste', '1500000');
    expect(monto(raiz)).toBe('1.500.000');
    expect(todo(raiz)).toContain('Coincide con lo que te toca en octubre.');
  });
});

describe('Reportar pago: envío y final', () => {
  it('«Enviando…», doble toque una sola vez y «Listo, ya lo enviaste» sin decir nunca «pagado»', async () => {
    let terminar: (v: unknown) => void = () => undefined;
    respuestaPago = () => new Promise((r) => (terminar = r));
    const raiz = await montar();
    await pulsar(raiz, 'Subir PDF');
    await act(async () => {
      const enviar = botones(raiz, 'Enviar a Marta')[0];
      enviar.props.onPress();
      enviar.props.onPress();
    });
    await esperar();
    expect(llamadasA('/pagos')).toHaveLength(1);
    expect(todo(raiz)).toContain('Enviando…');
    await act(async () => terminar({ id: 'nuevo' }));
    await esperar();
    const final = todo(raiz);
    expect(final).toContain('Listo, ya lo enviaste');
    expect(final).toContain('Marta recibe el aviso de octubre. Cuando lo apruebe, te llega el recibo.');
    expect(final).not.toMatch(/pagado|pago enviado/i);
    await pulsar(raiz, 'Ver mis pagos');
    expect(mockDismissTo).toHaveBeenLastCalledWith('/pagos');
    await pulsar(raiz, 'Volver al inicio');
    expect(mockDismissTo).toHaveBeenLastCalledWith('/mi-panel');
  });
});

describe('Más: «Leer comprobantes con IA»', () => {
  const interruptor = (raiz: ReactTestRenderer) =>
    raiz.root.findAll(
      (n) =>
        n.props.accessibilityLabel === 'Leer comprobantes con IA' &&
        typeof n.props.onPress === 'function',
    )[0];

  it('con la IA activa: encendido por defecto y al apagarlo se guarda', async () => {
    const raiz = await montar(<MasInquilino />);
    expect(interruptor(raiz).props.accessibilityState.checked).toBe(true);
    await act(async () => interruptor(raiz).props.onPress());
    await esperar();
    expect(interruptor(raiz).props.accessibilityState.checked).toBe(false);
    await expect(SecureStore.getItemAsync(CLAVE_LECTOR_IA)).resolves.toBe('no');
  });

  it('sin IA activa la fila no aparece', async () => {
    mockIa.mockResolvedValue({ ia: { activa: false } });
    const raiz = await montar(<MasInquilino />);
    expect(todo(raiz)).not.toContain('Leer comprobantes con IA');
  });
});

describe('Reportar pago: con el lector con IA apagado (RD5-8d)', () => {
  beforeEach(() => mockIa.mockResolvedValue({ ia: { activa: false } }));

  it('no ofrece llenarlos con IA ni sale la nota de privacidad del lector', async () => {
    const raiz = await montar();
    expect(conIa(raiz)).toBeUndefined();
    expect(todo(raiz)).not.toContain('servicio de IA');
  });

  it('la foto va a mano, sin llamar a la lectura', async () => {
    const raiz = await montar();
    await pulsar(raiz, 'Elegir foto');
    await esperar();
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(0);
    expect(todo(raiz)).toContain('Escribe los datos del pago');
    expect(todo(raiz)).not.toContain('servicio de IA');
    expect(monto(raiz)).toBe('1.500.000');
  });
});

describe('SelectorComprobante (RD5-8d)', () => {
  it('«Quitar» mide al menos 48 dp', async () => {
    const raiz = await montarSelector();
    const quitar = raiz.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        n.props.style !== undefined &&
        n.props.accessibilityLabel === 'Quitar comprobante',
    )[0];
    const { style } = quitar.props;
    const estilo = StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false }) : style);
    expect(estilo.minHeight).toBeGreaterThanOrEqual(48);
  });
});
