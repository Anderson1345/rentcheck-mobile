// RP20-B (v6, pantallas 70 a 72): la lectura con IA en Reportar pago. Es informativa (POST /pagos/leer-comprobante):
// se pide sola al elegir una foto, muestra el semáforo del servidor, llena lo que la persona no ha
// escrito y nunca bloquea ni envía el reporte (POST /pagos).
import type { ReactNode } from 'react';
import { Alert } from 'react-native';
import { act } from 'react-test-renderer';

import ReportarPago from '../../app/(inquilino)/reportar-pago';
import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import type { EstadoCuenta, PeriodoCuenta } from '../api/contratos';
import type { RespuestaLecturaComprobante } from '../api/lectorComprobante';
import { SelectorFecha } from '../componentes/contratos/SelectorFecha';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import {
  MENSAJE_IA_NO_DISPONIBLE,
  NOTA_PRIVACIDAD_IA,
  NOTA_SOLO_LEE,
  TEXTO_SIN_LECTURA,
} from '../pagos/lecturaComprobante';
import { crearToken } from '../pruebas/crearToken';
import {
  botonDe,
  cambiar,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

/** Sin el nombre del arrendador en estas respuestas, la pantalla dice «tu arrendador». */
const ENVIAR = 'Enviar a tu arrendador';

const mockGet = jest.fn();
const mockSubir = jest.fn();
const mockElegirFoto = jest.fn();
const mockDocumento = jest.fn();
const mockManipular = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: jest.fn(),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegirFoto(...a),
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...a: unknown[]) => mockDocumento(...a),
}));
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: (...a: unknown[]) => mockManipular(...a) },
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

// ---- Datos (reloj fijo: hoy es HOY_PRUEBAS, 2 de octubre de 2026 en Bogotá) ----

const periodo = (iso: string, estado: PeriodoCuenta['estado']): PeriodoCuenta => ({
  periodo: `${iso}T00:00:00.000Z`,
  fechaLimite: `${iso.slice(0, 8)}05T00:00:00.000Z`,
  canonVigenteCentavos: 150_000_000,
  estado,
  montoAprobadoCentavos: 0,
  referencia: 'REF-AAAAA-BBBBB',
});
const CUENTA: EstadoCuenta = {
  estadoPago: 'en_mora',
  periodos: [periodo('2026-09-01', 'VENCIDO'), periodo('2026-10-01', 'PENDIENTE')],
};
const resumen = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2027-12-31T00:00:00.000Z',
  unidad: { nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
  estado_pago: 'en_mora',
};

function responderGet(url: string): Promise<unknown> {
  const mapa: Record<string, unknown> = {
    // RD5-8d: con el lector apagado la app ya no lee la foto; estas pruebas son con el lector activo.
    '/auth/capacidades': { ia: { activa: true } },
    '/inquilino/contratos': [resumen],
    '/inquilino/contratos/c1/estado-cuenta': CUENTA,
    '/inquilino/contratos/c1/panel': {},
    '/pagos/mios?contratoId=c1': [],
  };
  return url in mapa ? Promise.resolve(mapa[url]) : Promise.reject(new Error(`Ruta: ${url}`));
}

const lecturaBase: RespuestaLecturaComprobante = {
  lectura: {
    monto_centavos: 150_000_000,
    fecha: '2026-10-01',
    medio: 'NEQUI',
    numero_aprobacion: '123456',
    referencia: 'REF-AAAAA-BBBBB',
    legible: true,
  },
  esperado: {
    periodo: '2026-10-01',
    monto_centavos: 150_000_000,
    referencia: 'REF-AAAAA-BBBBB',
    fecha: null,
  },
  reportado: { monto_centavos: 150_000_000, fecha: HOY_PRUEBAS },
  comparacion: { monto: 'IGUAL', fecha: 'IGUAL', referencia: 'IGUAL' },
  semaforo: 'VERDE',
  motivos: [],
  desde_cache: false,
};
const lectura = (extra: Partial<RespuestaLecturaComprobante>): RespuestaLecturaComprobante => ({
  ...lecturaBase,
  ...extra,
});

/** Respuesta (o error) de POST /pagos/leer-comprobante en la prueba actual. */
let respuestaLectura: () => Promise<unknown>;

function responderSubida(ruta: string): Promise<unknown> {
  if (ruta === '/pagos/leer-comprobante') return respuestaLectura();
  if (ruta === '/pagos') return Promise.resolve({ id: 'nuevo' });
  return Promise.reject(new Error(`Ruta: ${ruta}`));
}
const llamadasA = (ruta: string) => mockSubir.mock.calls.filter(([r]) => r === ruta);

// ---- Ayudas ----

const montar = (pantalla: ReactNode) =>
  renderizarPantalla(
    <ContratoSeleccionadoProvider>{pantalla}</ContratoSeleccionadoProvider>,
    sesion,
  );
type Raiz = Awaited<ReturnType<typeof montar>>['raiz'];
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    const boton =
      raiz.root.findAll(
        (n) =>
          typeof n.props.onPress === 'function' &&
          n.props.accessibilityRole === 'button' &&
          n.props.accessibilityLabel === titulo,
      )[0] ?? botonDe(raiz, titulo);
    boton.props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
let alerta: jest.SpyInstance;

let fotos = 0;
/** Elige una foto con la galería; cada foto preparada tiene una URI distinta. */
const elegirFoto = (raiz: Raiz) => {
  fotos += 1;
  const uri = `file:///cache/foto-${fotos}.jpg`;
  mockElegirFoto.mockResolvedValue({
    tipo: 'elegida',
    archivo: { uri: 'file:///cache/original.jpg', name: 'o.jpg', type: 'image/jpeg' },
  });
  mockManipular.mockReturnValue({
    resize: jest.fn().mockReturnThis(),
    renderAsync: jest.fn().mockResolvedValue({
      width: 800,
      height: 600,
      saveAsync: jest.fn().mockResolvedValue({ uri, width: 800, height: 600 }),
    }),
  });
  return pulsar(raiz, 'Elegir foto');
};
const elegirPdf = (raiz: Raiz) => {
  mockDocumento.mockResolvedValue({
    canceled: false,
    assets: [
      {
        name: 'recibo.pdf',
        size: 250_000,
        uri: 'file:///cache/DocumentPicker/recibo.pdf',
        mimeType: 'application/pdf',
        lastModified: 1,
      },
    ],
  });
  return pulsar(raiz, 'Subir PDF');
};
/** El día que se va a enviar, detrás de «Cambiar» en «Lo pagaste». */
const abrirFecha = async (raiz: Raiz) => {
  if (raiz.root.findAllByType(SelectorFecha).length === 0) await cambiar(raiz, 'Lo pagaste');
};
const fechaDelFormulario = async (raiz: Raiz) => {
  await abrirFecha(raiz);
  return raiz.root.findAllByType(SelectorFecha)[0].props.valor;
};
const cambiarFecha = async (raiz: Raiz, fecha: string) => {
  await abrirFecha(raiz);
  await act(async () => raiz.root.findAllByType(SelectorFecha)[0].props.onCambio(fecha));
};
const hayTarjeta = (raiz: Raiz) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'tarjeta-lectura-ia')
    .length > 0;

/** Reporta el pago con lo que haya en el formulario. */
const reportar = (raiz: Raiz) => pulsar(raiz, ENVIAR);
const enviarDeshabilitado = (raiz: Raiz) =>
  botonDe(raiz, ENVIAR).props.accessibilityState?.disabled;

beforeEach(() => {
  fijarReloj();
  jest.restoreAllMocks();
  for (const m of [mockGet, mockSubir, mockElegirFoto, mockDocumento, mockManipular]) m.mockReset();
  mockGet.mockImplementation(responderGet);
  mockSubir.mockImplementation(responderSubida);
  respuestaLectura = () => Promise.resolve(lecturaBase);
  mockParams = { contratoId: 'c1', periodo: '2026-10-01' };
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => restaurarReloj());

// ---------------------------------------------------------------------------------------------

describe('RP20-B: la foto se lee sola', () => {
  it('sin comprobante no se lee nada; el aviso de privacidad ya está a la vista y la foto se lee al elegirla', async () => {
    const { raiz } = await montar(<ReportarPago />);
    expect(hayBoton(raiz, 'Revisar con IA')).toBe(false);
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(0);
    expect(textosDe(raiz)).toContain(
      'La foto se envía a un servicio de IA para leerla. No se guarda.',
    );

    await elegirFoto(raiz);
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(1);
    expect(textosDe(raiz)).toContain(NOTA_PRIVACIDAD_IA);
  });

  it('con PDF no se lee, así que nunca se manda un PDF a la IA (no hay 415 posible)', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirPdf(raiz);
    expect(todo(raiz)).toContain('recibo.pdf');
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(0);

    // PDF → foto (se lee) → PDF (no se vuelve a leer).
    await pulsar(raiz, 'Cambiar el archivo');
    await elegirFoto(raiz);
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(1);
    await pulsar(raiz, 'Cambiar la foto');
    await elegirPdf(raiz);
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(1);
    expect(hayTarjeta(raiz)).toBe(false);
  });

  it('envía la foto con contrato, período, monto en centavos y fecha AAAA-MM-DD de Bogotá', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    const [[ruta, campo, archivo, extras, opciones]] = llamadasA('/pagos/leer-comprobante');
    expect(ruta).toBe('/pagos/leer-comprobante');
    expect(campo).toBe('comprobante');
    expect(archivo).toMatchObject({ type: 'image/jpeg', uri: `file:///cache/foto-${fotos}.jpg` });
    expect(extras).toEqual({
      contratoId: 'c1',
      periodo: '2026-10-01',
      monto_centavos: '150000000',
      fecha_reportada: HOY_PRUEBAS,
    });
    expect(opciones.tamanoMaximo).toBe(6 * 1024 * 1024);
    // Revisar no reporta: POST /pagos no se llamó y no se pidió confirmación.
    expect(llamadasA('/pagos')).toHaveLength(0);
    expect(alerta).not.toHaveBeenCalled();
  });

  it('sin monto escrito no manda monto_centavos', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirPdf(raiz);
    await escribirEn(raiz, 'Cuánto pagaste', '');
    await pulsar(raiz, 'Cambiar el archivo');
    await elegirFoto(raiz);
    const extras = llamadasA('/pagos/leer-comprobante')[0][3];
    expect(extras).not.toHaveProperty('monto_centavos');
  });

  it('un doble toque en "Volver a leer la foto" no repite la llamada', async () => {
    let resolver: (v: unknown) => void = () => undefined;
    respuestaLectura = () => Promise.reject(new ErrorSinConexion());
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    respuestaLectura = () => new Promise((r) => (resolver = r));
    await act(async () => {
      const volver = botonDe(raiz, 'Volver a leer la foto');
      volver.props.onPress();
      volver.props.onPress();
    });
    expect(llamadasA('/pagos/leer-comprobante')).toHaveLength(2);
    await act(async () => resolver(lecturaBase));
    await esperar();
    expect(hayTarjeta(raiz)).toBe(true);
  });
});

describe('RP20-B: tarjeta del resultado', () => {
  it('VERDE: "Todo coincide" con monto, fecha y referencia', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Todo coincide',
        'Monto: coincide ($1.500.000).',
        'Fecha: coincide (01/10/2026).',
        'Referencia: coincide (REF-AAAAA-BBBBB).',
        'La IA solo lee; quien aprueba es el arrendador.',
      ]),
    );
  });

  it('AMARILLO: traduce FECHA_SIN_DATO y REFERENCIA_SIN_DATO; lo que coincide también se dice', async () => {
    respuestaLectura = () =>
      Promise.resolve(
        lectura({
          lectura: { ...lecturaBase.lectura, fecha: null, referencia: null },
          comparacion: { monto: 'IGUAL', fecha: 'SIN_DATO', referencia: 'SIN_DATO' },
          semaforo: 'AMARILLO',
          motivos: ['FECHA_SIN_DATO', 'REFERENCIA_SIN_DATO'],
        }),
      );
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Revisa algunos datos',
        'Monto: coincide ($1.500.000).',
        'Fecha: la IA no la encontró en la foto.',
        'Referencia: la IA no la encontró en la foto. La de este período es REF-AAAAA-BBBBB.',
        NOTA_SOLO_LEE,
      ]),
    );
    expect(todo(raiz)).not.toContain('FECHA_SIN_DATO');
  });

  it('ROJO: MONTO_NO_COINCIDE muestra lo leído, lo escrito y el saldo esperado en pesos', async () => {
    respuestaLectura = () =>
      Promise.resolve(
        lectura({
          lectura: { ...lecturaBase.lectura, monto_centavos: 140_000_000 },
          comparacion: { monto: 'DIFIERE', fecha: 'IGUAL', referencia: 'DIFIERE' },
          semaforo: 'ROJO',
          motivos: ['MONTO_NO_COINCIDE', 'REFERENCIA_NO_COINCIDE'],
        }),
      );
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Hay datos que no coinciden',
        'Monto: no coincide. El comprobante dice $1.400.000, escribiste $1.500.000, el saldo del período es $1.500.000.',
        'Fecha: coincide (01/10/2026).',
        'Referencia: la del comprobante no es la de este período (REF-AAAAA-BBBBB).',
        NOTA_SOLO_LEE,
      ]),
    );
    // El formulario sigue usable: se puede reportar igual.
    await reportar(raiz);
    expect(llamadasA('/pagos')).toHaveLength(1);
  });

  it('SIN_LECTURA: explica que no se leyó nada, sin mostrar los motivos técnicos', async () => {
    respuestaLectura = () =>
      Promise.resolve(
        lectura({
          lectura: {
            monto_centavos: null,
            fecha: null,
            medio: null,
            numero_aprobacion: null,
            referencia: null,
            legible: false,
          },
          comparacion: null,
          semaforo: 'SIN_LECTURA',
          motivos: ['No se pudo leer ningún dato del comprobante; continúa con el reporte manual.'],
        }),
      );
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining(['No pudimos leer el comprobante', TEXTO_SIN_LECTURA, NOTA_SOLO_LEE]),
    );
    expect(todo(raiz)).not.toContain('continúa con el reporte manual');
    expect(hayBoton(raiz, 'Usar datos leídos')).toBe(false);
    await reportar(raiz);
    expect(llamadasA('/pagos')).toHaveLength(1);
  });

  it('cambiar la foto borra el resultado anterior', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(hayTarjeta(raiz)).toBe(true);
    respuestaLectura = () => new Promise(() => undefined);
    await pulsar(raiz, 'Cambiar la foto');
    await elegirFoto(raiz);
    expect(hayTarjeta(raiz)).toBe(false);
    expect(todo(raiz)).not.toContain('Todo coincide');
  });

  it('soltar la foto borra el resultado y el botón de envío', async () => {
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    await pulsar(raiz, 'Cambiar la foto');
    expect(hayTarjeta(raiz)).toBe(false);
    expect(hayBoton(raiz, ENVIAR)).toBe(false);
  });

  it('una respuesta que llega tarde para la foto anterior no se muestra', async () => {
    let resolver: (v: unknown) => void = () => undefined;
    respuestaLectura = () => new Promise((r) => (resolver = r));
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    await pulsar(raiz, 'Prefiero escribirlos yo');
    await pulsar(raiz, 'Cambiar la foto');
    await elegirFoto(raiz);
    await act(async () => resolver(lecturaBase));
    await esperar();
    expect(hayTarjeta(raiz)).toBe(false);
  });
});

describe('RP20-B: los datos leídos quedan prellenados', () => {
  const leida = lectura({
    lectura: { ...lecturaBase.lectura, monto_centavos: 140_000_000, fecha: '2026-10-01' },
    reportado: { monto_centavos: null, fecha: HOY_PRUEBAS },
    comparacion: { monto: 'DIFIERE', fecha: 'DIFIERE', referencia: 'IGUAL' },
    semaforo: 'ROJO',
    motivos: ['MONTO_NO_COINCIDE', 'FECHA_NO_COINCIDE'],
  });

  it('llena el monto y la fecha que la persona no tocó; no envía el reporte y se puede editar', async () => {
    respuestaLectura = () => Promise.resolve(leida);
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(hayBoton(raiz, 'Usar datos leídos')).toBe(false);
    expect(campoDe(raiz, 'Cuánto pagaste')?.props.value).toBe('1.400.000');
    expect(await fechaDelFormulario(raiz)).toBe('2026-10-01');
    // Nada se envía solo.
    expect(alerta).not.toHaveBeenCalled();
    expect(llamadasA('/pagos')).toHaveLength(0);

    // La persona puede corregirlos.
    await escribirEn(raiz, 'Cuánto pagaste', '1450000');
    expect(campoDe(raiz, 'Cuánto pagaste')?.props.value).toBe('1.450.000');
  });

  it('no pisa lo que la persona escribió: monto y fecha escritos se quedan', async () => {
    respuestaLectura = () => Promise.resolve(leida);
    const { raiz } = await montar(<ReportarPago />);
    await elegirPdf(raiz);
    await escribirEn(raiz, 'Cuánto pagaste', '1450000');
    await cambiarFecha(raiz, '2026-09-30');
    await pulsar(raiz, 'Cambiar el archivo');
    await elegirFoto(raiz);
    expect(hayTarjeta(raiz)).toBe(true);
    expect(campoDe(raiz, 'Cuánto pagaste')?.props.value).toBe('1.450.000');
    expect(await fechaDelFormulario(raiz)).toBe('2026-09-30');
  });

  it('con el monto escrito solo llena la fecha', async () => {
    respuestaLectura = () => Promise.resolve(leida);
    const { raiz } = await montar(<ReportarPago />);
    await elegirPdf(raiz);
    await escribirEn(raiz, 'Cuánto pagaste', '1450000');
    await pulsar(raiz, 'Cambiar el archivo');
    await elegirFoto(raiz);
    expect(campoDe(raiz, 'Cuánto pagaste')?.props.value).toBe('1.450.000');
    expect(await fechaDelFormulario(raiz)).toBe('2026-10-01');
  });

  it('una fecha leída futura o anterior al contrato no se usa', async () => {
    respuestaLectura = () =>
      Promise.resolve(
        lectura({
          ...leida,
          lectura: { ...leida.lectura, monto_centavos: null, fecha: '2026-10-15' },
        }),
      );
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(hayBoton(raiz, 'Usar datos leídos')).toBe(false);
    expect(await fechaDelFormulario(raiz)).toBe(HOY_PRUEBAS);
  });
});

describe('RP20-B: errores de la revisión (el reporte sigue disponible)', () => {
  it('429 con reintentar_en_segundos: lo indica y deja reportar', async () => {
    respuestaLectura = () =>
      Promise.reject(
        new ErrorApi({
          status: 429,
          codigo: 'IA_PROVEEDOR_OCUPADO',
          mensaje: 'Ocupado',
          detalles: { reintentar_en_segundos: 30 },
        }),
      );
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(textosDe(raiz)).toContain(
      'La revisión con IA no está disponible ahora. Puedes reportar el pago normalmente. Podrás volver a intentarlo en 30 segundos.',
    );
    await reportar(raiz);
    expect(llamadasA('/pagos')).toHaveLength(1);
    expect(todo(raiz)).toContain('Listo, ya lo enviaste');
  });

  it('429 sin espera (cuota agotada): mensaje general', async () => {
    respuestaLectura = () =>
      Promise.reject(new ErrorApi({ status: 429, codigo: 'IA_CUOTA_AGOTADA', mensaje: 'Cuota' }));
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(textosDe(raiz)).toContain(MENSAJE_IA_NO_DISPONIBLE);
  });

  it('503: mensaje general y se puede reportar', async () => {
    respuestaLectura = () =>
      Promise.reject(new ErrorApi({ status: 503, codigo: null, mensaje: 'IA no disponible' }));
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(textosDe(raiz)).toContain(MENSAJE_IA_NO_DISPONIBLE);
    expect(hayTarjeta(raiz)).toBe(false);
    await reportar(raiz);
    expect(llamadasA('/pagos')).toHaveLength(1);
  });

  it.each([
    ['sin conexión', new ErrorSinConexion()],
    ['tiempo agotado', new ErrorTimeout()],
  ])('%s: mensaje general', async (_nombre, error) => {
    respuestaLectura = () => Promise.reject(error);
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(textosDe(raiz)).toContain(MENSAJE_IA_NO_DISPONIBLE);
    expect(enviarDeshabilitado(raiz)).not.toBe(true);
  });

  it.each([
    [
      new ErrorApi({ status: 409, codigo: 'PERIODO_YA_PAGADO', mensaje: '' }),
      'Ese período ya está pagado. Revisa el período que vas a reportar.',
    ],
    [
      new ErrorApi({ status: 409, codigo: 'CONTRATO_NO_ACTIVO', mensaje: '' }),
      'La revisión con IA solo está disponible para contratos activos. Puedes reportar el pago normalmente.',
    ],
    [
      new ErrorApi({ status: 409, codigo: 'SIN_PERIODOS_PENDIENTES', mensaje: '' }),
      'Este contrato no tiene períodos pendientes, así que no hay con qué comparar el comprobante.',
    ],
    [
      new ErrorApi({ status: 413, codigo: 'CARGA_DEMASIADO_GRANDE', mensaje: '' }),
      'La foto es demasiado grande para revisarla con IA (máximo 6 MB). Puedes reportar el pago normalmente.',
    ],
    [
      new ErrorApi({ status: 415, codigo: 'ARCHIVO_CONTENIDO_INVALIDO', mensaje: '' }),
      'La foto no se pudo revisar: usa una foto JPG o PNG. Puedes reportar el pago normalmente.',
    ],
  ])('%s → mensaje específico en español', async (error, mensaje) => {
    respuestaLectura = () => Promise.reject(error);
    const { raiz } = await montar(<ReportarPago />);
    await elegirFoto(raiz);
    expect(textosDe(raiz)).toContain(mensaje);
    expect(hayBoton(raiz, ENVIAR)).toBe(true);
  });
});
