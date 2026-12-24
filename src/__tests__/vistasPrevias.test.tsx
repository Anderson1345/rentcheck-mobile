// Vistas previas de incremento y prórroga (P1-A2, B-90): antes de confirmar, la pantalla pide al servidor
// cómo quedará el canon o la fecha de fin (GET .../vista-previa) y lo muestra; mientras carga o si falla
// no se puede confirmar. El POST no cambia. La app no calcula nada: redondeo y plazos son del servidor.
import { act } from 'react-test-renderer';

import Incremento from '../../app/(arrendador)/contrato/[id]/incremento';
import Prorroga from '../../app/(arrendador)/contrato/[id]/prorroga';
import { ErrorApi } from '../api/cliente';
import type { ContratoDetalle } from '../api/contratos';
import { mensajeDeErrorAccion } from '../api/errores';
import { RETRASO_VISTA_PREVIA_MS } from '../contratos/vistaPrevia';
import { botonDe, escribirEn, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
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
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const BASE = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2025-10-01T00:00:00.000Z',
  fecha_fin: '2027-09-30T00:00:00.000Z',
  canon_centavos: 100_000_000,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  dia_pago: 5,
  forma_pago: 'Transferencia',
  datos_recaudo: null,
  deposito_centavos: null,
  vinculado: false,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  codigo_acceso: null,
  incrementos_ipc: [],
  aviso_no_renovacion: {
    estado: 'NINGUNO',
    dado_por: null,
    dado_en: null,
    motivo: null,
    puede_dar: true,
    puede_cancelar: false,
  },
  terminacion_anticipada: {
    estado: 'NINGUNA',
    solicitada_por: null,
    solicitada_en: null,
    motivo: null,
    fecha_efectiva: null,
    confirmada_por: null,
    confirmada_en: null,
    puede_confirmar: false,
    puede_cancelar: false,
  },
} as unknown as ContratoDetalle;

const VP_INCREMENTO = {
  canon_actual_centavos: 100_000_000,
  canon_nuevo_centavos: 105_100_000,
  porcentaje: 5.1,
  fecha_efectiva: '2026-10-02T00:00:00.000Z',
};
const vpProrroga = (meses: number, fin: string) => ({
  fecha_fin_actual: '2027-09-30T00:00:00.000Z',
  fecha_fin_nueva: fin,
  meses,
});

/** Una respuesta que se resuelve (o falla) a mano, para probar el orden de llegada. */
function pendiente<T>() {
  let resolver!: (v: T) => void;
  let rechazar!: (e: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

const esperar = (ms = 15) =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, ms));
  });
/** Deja pasar el retraso con el que se pide la vista previa al escribir. */
const pasarRetraso = async () => {
  await esperar(RETRASO_VISTA_PREVIA_MS + 80);
  await esperar(30); // el render que sigue al retraso es el que pide al servidor
};
const montar = async (pantalla: React.ReactElement) => {
  const r = await renderizarPantalla(pantalla);
  await esperar();
  return r;
};
const porTestID = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const filasResumen = (raiz: Raiz) =>
  porTestID(raiz, 'vista-previa')
    .flatMap((v) => v.findAll((n) => typeof n.type === 'string' && n.props.accessible === true))
    .map((n) => n.props.accessibilityLabel as string);
const tocar = (raiz: Raiz, etiqueta: string) =>
  act(async () => {
    raiz.root
      .find((n) => n.props.accessibilityLabel === etiqueta && !!n.props.onPress)
      .props.onPress();
  });
/** Marca «Entiendo lo que esto significa» si no lo está: así el botón solo depende de la vista previa. */
const marcar = async (raiz: Raiz) => {
  const casilla = raiz.root.find((n) => n.props.testID === 'casilla-entiendo' && !!n.props.onPress);
  if (!casilla.props.accessibilityState.checked) await act(async () => casilla.props.onPress());
};
const desactivado = (raiz: Raiz, titulo: string) =>
  botonDe(raiz, titulo).props.accessibilityState.disabled === true;
const rutasVistaPrevia = () =>
  mockGet.mock.calls.map((c) => c[0] as string).filter((r) => r.includes('vista-previa'));
const api = (status: number, codigo: string, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje: 'x', detalles });

beforeEach(() => {
  jest.restoreAllMocks();
  mockGet.mockReset();
  mockPost.mockReset();
  mockBack.mockReset();
  mockParams = { id: 'c1' };
  fijarReloj();
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos/c1') return BASE;
    if (ruta === '/contratos/c1/documentos') return [];
    if (ruta === '/contratos/c1/estado-cuenta') return { estadoPago: 'al_dia', periodos: [] };
    if (ruta === '/contratos') return [];
    throw new Error(`GET inesperado ${ruta}`);
  });
});
afterEach(restaurarReloj);

/** Programa la respuesta de la vista previa de incremento (ruta exacta con o sin porcentaje). */
function programar(ruta: string, respuesta: unknown | Error | Promise<unknown>) {
  const anterior = mockGet.getMockImplementation()!;
  mockGet.mockImplementation(async (r: string) => {
    if (r === ruta) {
      if (respuesta instanceof Error) throw respuesta;
      return respuesta;
    }
    return anterior(r);
  });
}

describe('Incremento: vista previa (B-90)', () => {
  it('con el IPC (sin porcentaje): pide la vista previa sin query y muestra canon actual → nuevo, porcentaje y fecha', async () => {
    programar('/contratos/c1/incremento/vista-previa', VP_INCREMENTO);
    const { raiz } = await montar(<Incremento />);
    expect(rutasVistaPrevia()).toEqual(['/contratos/c1/incremento/vista-previa']);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['$1.051.000', 'Hoy paga $1.000.000. Son $51.000 más.']),
    );
    expect(filasResumen(raiz)).toEqual([
      'Sube: 5,1 %',
      'Empieza: El 2 de octubre de 2026',
      'Queda por escrito: Se genera un otrosí',
    ]);
    await marcar(raiz);
    expect(desactivado(raiz, 'Subir el arriendo')).toBe(false);
  });

  it('con otro porcentaje: lo pide con ?porcentaje= después del retraso (no en cada tecla)', async () => {
    programar('/contratos/c1/incremento/vista-previa', VP_INCREMENTO);
    programar('/contratos/c1/incremento/vista-previa?porcentaje=4.5', {
      ...VP_INCREMENTO,
      canon_nuevo_centavos: 104_500_000,
      porcentaje: 4.5,
    });
    const { raiz } = await montar(<Incremento />);
    await tocar(raiz, 'Otro porcentaje');
    await escribirEn(raiz, 'Porcentaje', '4');
    await escribirEn(raiz, 'Porcentaje', '4,');
    await escribirEn(raiz, 'Porcentaje', '4,5');
    // Antes del retraso, el botón no deja confirmar un valor que aún no se calculó.
    await marcar(raiz);
    expect(desactivado(raiz, 'Subir el arriendo')).toBe(true);
    await pasarRetraso();
    expect(rutasVistaPrevia()).toEqual([
      '/contratos/c1/incremento/vista-previa',
      '/contratos/c1/incremento/vista-previa?porcentaje=4.5',
    ]);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['$1.045.000', 'Hoy paga $1.000.000. Son $45.000 más.']),
    );
    expect(filasResumen(raiz)).toEqual([
      'Sube: 4,5 %',
      'Empieza: El 2 de octubre de 2026',
      'Queda por escrito: Se genera un otrosí',
    ]);
    await marcar(raiz);
    expect(desactivado(raiz, 'Subir el arriendo')).toBe(false);
  });

  it('un porcentaje que no se puede leer no pide nada y al tocar el botón el campo dice qué corregir', async () => {
    programar('/contratos/c1/incremento/vista-previa', VP_INCREMENTO);
    const { raiz } = await montar(<Incremento />);
    await tocar(raiz, 'Otro porcentaje');
    await escribirEn(raiz, 'Porcentaje', 'abc');
    await pasarRetraso();
    expect(rutasVistaPrevia()).toEqual(['/contratos/c1/incremento/vista-previa']);
    expect(textosDe(raiz)).toContain('Escribe un porcentaje para ver cuánto pagaría.');
    expect(filasResumen(raiz)).toEqual([]);
    expect(textosDe(raiz).join(' | ')).not.toContain('Calculando');
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Subir el arriendo').props.onPress());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('mientras carga: "Calculando…" y el botón de confirmar deshabilitado (aunque se llame, no confirma)', async () => {
    const lenta = pendiente<typeof VP_INCREMENTO>();
    programar('/contratos/c1/incremento/vista-previa', lenta.promesa);
    const { raiz } = await montar(<Incremento />);
    expect(textosDe(raiz)).toContain('Calculando cuánto pagaría…');
    expect(filasResumen(raiz)).toEqual([]);
    await marcar(raiz);
    expect(desactivado(raiz, 'Subir el arriendo')).toBe(true);
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Subir el arriendo').props.onPress());
    expect(mockPost).not.toHaveBeenCalled();

    await act(async () => lenta.resolver(VP_INCREMENTO));
    await esperar();
    expect(textosDe(raiz)).toContain('$1.051.000');
    await marcar(raiz);
    expect(desactivado(raiz, 'Subir el arriendo')).toBe(false);
  });

  it.each([
    [
      'INCREMENTO_ANTES_DE_12_MESES',
      409,
      { puede_aplicarse_desde: '2027-10-01' },
      'Podrás aplicar el incremento desde el 01/10/2027.',
    ],
    ['IPC_NO_CONFIGURADO', 409, { anio: 2025 }, undefined],
    ['PORCENTAJE_SUPERIOR_AL_IPC', 409, { ipc_referencia_porcentaje: '5.1' }, undefined],
    ['CONTRATO_NO_ACTIVO', 409, undefined, 'El contrato no está activo.'],
  ])(
    'error %s: muestra el mensaje en español con sus detalles y no deja confirmar',
    async (codigo, status, detalles, literal) => {
      const error = api(status, codigo, detalles);
      programar('/contratos/c1/incremento/vista-previa', error);
      const { raiz } = await montar(<Incremento />);
      const mensaje = mensajeDeErrorAccion(error);
      expect(textosDe(raiz)).toContain(mensaje);
      if (literal) expect(mensaje).toBe(literal);
      await marcar(raiz);
      expect(desactivado(raiz, 'Subir el arriendo')).toBe(true);
      await marcar(raiz);
      await act(async () => botonDe(raiz, 'Subir el arriendo').props.onPress());
      expect(mockPost).not.toHaveBeenCalled();
      expect(mockPost).not.toHaveBeenCalled();
      // No se inventa un canon nuevo.
      expect(filasResumen(raiz)).toEqual([]);
      expect(textosDe(raiz)).toContain('No pudimos calcular cuánto pagaría.');
      expect(textosDe(raiz)).not.toContain('Camilo pasaría a pagar');
    },
  );

  it('el mensaje de IPC superior usa el tope del servidor (5,1 %)', async () => {
    const error = api(409, 'PORCENTAJE_SUPERIOR_AL_IPC', { ipc_referencia_porcentaje: '5.1' });
    programar('/contratos/c1/incremento/vista-previa', error);
    const { raiz } = await montar(<Incremento />);
    expect(textosDe(raiz).join(' ')).toContain('5,1');
  });

  it('confirmar sigue llamando al POST como antes (sin cuerpo con el IPC)', async () => {
    programar('/contratos/c1/incremento/vista-previa', VP_INCREMENTO);
    mockPost.mockResolvedValue({
      incremento_ipc: {
        id: 'i1',
        canon_anterior_centavos: 100_000_000,
        canon_nuevo_centavos: 105_100_000,
        porcentaje_ipc_aplicado: '5.10',
      },
    });
    const { raiz } = await montar(<Incremento />);
    // Sin marcar la casilla no se envía nada.
    expect(desactivado(raiz, 'Subir el arriendo')).toBe(true);
    await act(async () => botonDe(raiz, 'Subir el arriendo').props.onPress());
    expect(mockPost).not.toHaveBeenCalled();
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Subir el arriendo').props.onPress());
    await esperar();
    expect(mockPost).toHaveBeenCalledWith('/contratos/c1/aplicar-incremento', undefined, {
      tiempo: 60_000,
    });
    expect(textosDe(raiz)).toContain('Quedó la subida');
  });

  it('confirmar con otro porcentaje envía ese porcentaje', async () => {
    programar('/contratos/c1/incremento/vista-previa', VP_INCREMENTO);
    programar('/contratos/c1/incremento/vista-previa?porcentaje=4.5', {
      ...VP_INCREMENTO,
      canon_nuevo_centavos: 104_500_000,
      porcentaje: 4.5,
    });
    mockPost.mockResolvedValue({
      incremento_ipc: {
        id: 'i1',
        canon_anterior_centavos: 100_000_000,
        canon_nuevo_centavos: 104_500_000,
        porcentaje_ipc_aplicado: '4.50',
      },
    });
    const { raiz } = await montar(<Incremento />);
    await tocar(raiz, 'Otro porcentaje');
    await escribirEn(raiz, 'Porcentaje', '4,5');
    await pasarRetraso();
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Subir el arriendo').props.onPress());
    await esperar();
    expect(mockPost).toHaveBeenCalledWith(
      '/contratos/c1/aplicar-incremento',
      { porcentaje: 4.5 },
      { tiempo: 60_000 },
    );
  });
});

describe('Prórroga: vista previa (B-90)', () => {
  it('mismo término inicial: pide sin meses y muestra fin actual → nuevo y los meses del servidor', async () => {
    programar('/contratos/c1/prorroga/vista-previa', vpProrroga(12, '2028-09-30T00:00:00.000Z'));
    const { raiz } = await montar(<Prorroga />);
    expect(rutasVistaPrevia()).toEqual(['/contratos/c1/prorroga/vista-previa']);
    expect(filasResumen(raiz)).toEqual([
      'Nueva fecha final: El 30 de septiembre de 2028',
      'Se alarga: 12 meses',
      'Arriendo: $1.000.000, no cambia',
      'Queda por escrito: Se genera un otrosí',
    ]);
    expect(textosDe(raiz)).toContain('Hoy termina el 30 de septiembre de 2027');
    await marcar(raiz);
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(false);
  });

  it('una opción fija (6 meses) pide ?meses=6 enseguida, sin esperar el retraso', async () => {
    programar('/contratos/c1/prorroga/vista-previa', vpProrroga(12, '2028-09-30T00:00:00.000Z'));
    programar(
      '/contratos/c1/prorroga/vista-previa?meses=6',
      vpProrroga(6, '2028-03-30T00:00:00.000Z'),
    );
    const { raiz } = await montar(<Prorroga />);
    await tocar(raiz, '6 meses');
    await esperar();
    expect(rutasVistaPrevia()).toContain('/contratos/c1/prorroga/vista-previa?meses=6');
    expect(filasResumen(raiz)).toContain('Nueva fecha final: El 30 de marzo de 2028');
    expect(filasResumen(raiz)).toContain('Se alarga: 6 meses');
  });

  it('mientras carga: "Calculando…" y no se puede confirmar', async () => {
    const lenta = pendiente<ReturnType<typeof vpProrroga>>();
    programar('/contratos/c1/prorroga/vista-previa', lenta.promesa);
    const { raiz } = await montar(<Prorroga />);
    expect(filasResumen(raiz)).toContain('Nueva fecha final: Calculando…');
    await marcar(raiz);
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(true);
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Alargar el contrato').props.onPress());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('al escribir los meses, espera el retraso y pide solo el último valor', async () => {
    programar('/contratos/c1/prorroga/vista-previa', vpProrroga(12, '2028-09-30T00:00:00.000Z'));
    programar(
      '/contratos/c1/prorroga/vista-previa?meses=18',
      vpProrroga(18, '2029-03-30T00:00:00.000Z'),
    );
    const { raiz } = await montar(<Prorroga />);
    await tocar(raiz, 'Otro');
    await escribirEn(raiz, 'Meses', '1');
    await escribirEn(raiz, 'Meses', '18');
    await pasarRetraso();
    const rutas = rutasVistaPrevia();
    expect(rutas).toContain('/contratos/c1/prorroga/vista-previa?meses=18');
    expect(rutas).not.toContain('/contratos/c1/prorroga/vista-previa?meses=1');
    expect(filasResumen(raiz)).toContain('Nueva fecha final: El 30 de marzo de 2029');
  });

  it('carrera: la respuesta vieja (6 meses) que llega tarde NO pisa la nueva (18 meses)', async () => {
    const vieja = pendiente<ReturnType<typeof vpProrroga>>();
    const nueva = pendiente<ReturnType<typeof vpProrroga>>();
    programar('/contratos/c1/prorroga/vista-previa', vpProrroga(12, '2028-09-30T00:00:00.000Z'));
    programar('/contratos/c1/prorroga/vista-previa?meses=6', vieja.promesa);
    programar('/contratos/c1/prorroga/vista-previa?meses=18', nueva.promesa);
    const { raiz } = await montar(<Prorroga />);
    await tocar(raiz, 'Otro');
    await escribirEn(raiz, 'Meses', '6');
    await pasarRetraso(); // sale la petición de 6 meses y queda pendiente
    await escribirEn(raiz, 'Meses', '18');
    await pasarRetraso(); // sale la de 18 meses

    // Primero llega la nueva y después la vieja.
    await act(async () => nueva.resolver(vpProrroga(18, '2029-03-30T00:00:00.000Z')));
    await esperar();
    await act(async () => vieja.resolver(vpProrroga(6, '2028-03-30T00:00:00.000Z')));
    await esperar();

    expect(filasResumen(raiz)).toContain('Se alarga: 18 meses');
    expect(filasResumen(raiz)).toContain('Nueva fecha final: El 30 de marzo de 2029');
    expect(filasResumen(raiz).join(' | ')).not.toContain('2028-03');
    expect(filasResumen(raiz).join(' | ')).not.toContain('30 de marzo de 2028');
    await marcar(raiz);
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(false);
  });

  it('carrera con error: un error viejo que llega tarde no tapa la vista previa nueva', async () => {
    const vieja = pendiente<ReturnType<typeof vpProrroga>>();
    programar('/contratos/c1/prorroga/vista-previa', vpProrroga(12, '2028-09-30T00:00:00.000Z'));
    programar('/contratos/c1/prorroga/vista-previa?meses=60', vieja.promesa);
    programar(
      '/contratos/c1/prorroga/vista-previa?meses=18',
      vpProrroga(18, '2029-03-30T00:00:00.000Z'),
    );
    const { raiz } = await montar(<Prorroga />);
    await tocar(raiz, 'Otro');
    await escribirEn(raiz, 'Meses', '60');
    await pasarRetraso();
    await escribirEn(raiz, 'Meses', '18');
    await pasarRetraso();
    await act(async () => vieja.rechazar(api(409, 'PRORROGA_FUERA_DE_VENTANA')));
    await esperar();
    expect(filasResumen(raiz)).toContain('Nueva fecha final: El 30 de marzo de 2029');
    await marcar(raiz);
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(false);
  });

  it('PRORROGA_FUERA_DE_VENTANA: muestra las fechas de los detalles y no deja confirmar', async () => {
    const error = api(409, 'PRORROGA_FUERA_DE_VENTANA', {
      puede_prorrogarse_desde: '2026-07-02',
      puede_prorrogarse_hasta: '2026-09-29',
    });
    programar('/contratos/c1/prorroga/vista-previa', error);
    const { raiz } = await montar(<Prorroga />);
    const mensaje = mensajeDeErrorAccion(error);
    expect(mensaje).toContain('02/07/2026');
    expect(mensaje).toContain('29/09/2026');
    expect(textosDe(raiz)).toContain(mensaje);
    await marcar(raiz);
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(true);
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Alargar el contrato').props.onPress());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('CONTRATO_NO_ACTIVO: mensaje en español y sin confirmar', async () => {
    programar('/contratos/c1/prorroga/vista-previa', api(409, 'CONTRATO_NO_ACTIVO'));
    const { raiz } = await montar(<Prorroga />);
    expect(textosDe(raiz)).toContain('El contrato no está activo.');
    await marcar(raiz);
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(true);
  });

  it('confirmar sigue llamando al POST como antes', async () => {
    programar('/contratos/c1/prorroga/vista-previa', vpProrroga(12, '2028-09-30T00:00:00.000Z'));
    mockPost.mockResolvedValue({
      prorroga: {
        id: 'p1',
        fecha_aplicacion: '2026-10-02T00:00:00.000Z',
        fecha_fin_anterior: '2027-09-30T00:00:00.000Z',
        fecha_fin_nueva: '2028-09-30T00:00:00.000Z',
        meses: 12,
        tipo: 'MANUAL',
      },
    });
    const { raiz } = await montar(<Prorroga />);
    // Sin marcar la casilla no se envía nada.
    expect(desactivado(raiz, 'Alargar el contrato')).toBe(true);
    await act(async () => botonDe(raiz, 'Alargar el contrato').props.onPress());
    expect(mockPost).not.toHaveBeenCalled();
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Alargar el contrato').props.onPress());
    await esperar();
    expect(mockPost).toHaveBeenCalledWith('/contratos/c1/prorrogar', undefined, { tiempo: 60_000 });
    expect(textosDe(raiz)).toContain('El contrato quedó alargado');
  });
});
