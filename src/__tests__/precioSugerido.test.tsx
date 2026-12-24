// «Sugerir precio» (RV6, pantalla 27): pedirlo sin llenar nada o con arriendos parecidos, con cifra, sin datos,
// sin tope, límite de peticiones, error, la gráfica y usar la cifra como precio de la unidad.
import { act } from 'react-test-renderer';

import Precio from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/precio';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { NO_ES_AVALUO } from '../componentes/v6/precio/ResultadoPrecio';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { precioEjemplo, precioSinDatos } from '../pruebas/datosPrecio';
import {
  botonDe,
  escribirEn,
  hayBoton,
  pulsar as pulsarSinEsperar,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await pulsarSinEsperar(raiz, titulo);
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
const con = (raiz: Raiz, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);

const RUTA = '/unidades/u1/precio-sugerido';
let contratos: unknown[] = [];
let inmueble = inmuebleEjemplo();

beforeEach(() => {
  for (const m of [mockGet, mockPost, mockPatch, mockPush, mockBack]) m.mockReset();
  mockParams = { id: 'i1', unidadId: 'u1' };
  contratos = [];
  inmueble = inmuebleEjemplo();
  mockGet.mockImplementation(async (ruta: string) =>
    ruta === '/contratos' ? contratos : ruta === '/inmuebles/i1' ? inmueble : [],
  );
  mockPost.mockResolvedValue(precioEjemplo());
  mockPatch.mockResolvedValue(unidadEjemplo());
});

describe('pedir el precio', () => {
  it('se puede sin llenar nada: manda un cuerpo vacío', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    expect(mockPost).not.toHaveBeenCalled();
    await pulsar(raiz, 'Ver el precio');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith(RUTA, {});
  });

  it('con lo que cuenta y un arriendo parecido', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await escribirEn(raiz, 'Cuéntanos cómo es (opcional)', 'Remodelado, piso 5');
    await pulsar(raiz, 'Agregar un arriendo');
    await escribirEn(raiz, 'Piden al mes', '1700000');
    await escribirEn(raiz, 'Área en m²', '60');
    await pulsar(raiz, 'Ver el precio');
    expect(mockPost).toHaveBeenCalledWith(RUTA, {
      descripcion: 'Remodelado, piso 5',
      comparables: [{ canon_centavos: 170_000_000, area_m2: 60 }],
    });
    expect(con(raiz, 'punto-parecido')).toHaveLength(1);
  });

  it('un arriendo sin valor no se manda: se marca y se puede quitar', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Agregar un arriendo');
    await escribirEn(raiz, 'Área en m²', '60');
    await pulsar(raiz, 'Ver el precio');
    expect(mockPost).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Escribe cuánto piden al mes.');
    await pulsar(raiz, 'Quitar este');
    await pulsar(raiz, 'Ver el precio');
    expect(mockPost).toHaveBeenCalledWith(RUTA, {});
  });

  it('hasta cinco arriendos parecidos', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Agregar un arriendo');
    for (let i = 0; i < 4; i++) await pulsar(raiz, 'Agregar otro');
    expect(con(raiz, 'arriendo-parecido')).toHaveLength(5);
    expect(hayBoton(raiz, 'Agregar otro')).toBe(false);
    expect(todo(raiz)).toContain('Puedes escribir hasta 5.');
  });

  it('doble toque: una sola petición, y dice que está calculando', async () => {
    let responder!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (responder = r)));
    const { raiz } = await renderizarPantalla(<Precio />);
    const tocar = botonDe(raiz, 'Ver el precio').props.onPress;
    await act(async () => {
      tocar();
      tocar();
    });
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz)).toContain('Calculando…');
    await act(async () => responder(precioEjemplo()));
    await esperar();
    expect(textosDe(raiz)).toContain('$1.850.000');
  });

  it('salir mientras calcula no deja la app trabajando sin descanso', async () => {
    let responder!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (responder = r)));
    const { raiz, cliente } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    const relojes = jest.spyOn(globalThis, 'setTimeout');
    await act(async () => raiz.unmount());
    await new Promise<void>((r) => setTimeout(r, 150));
    // Repetirse sin espera es justo lo que no debe pasar.
    expect(relojes.mock.calls.filter(([, espera]) => espera === 0).length).toBeLessThan(3);
    relojes.mockRestore();
    responder(precioEjemplo());
    await new Promise<void>((r) => setTimeout(r, 10));
    cliente.clear();
  });

  it.each([
    [
      'límite de peticiones',
      new ErrorApi({ status: 429, codigo: null, mensaje: 'ThrottlerException' }),
      /espera|intentos|solicitudes/i,
    ],
    [
      'error del servidor',
      new ErrorApi({ status: 500, codigo: 'ERROR_INTERNO', mensaje: 'x' }),
      /Ocurrió un error en el servidor/,
    ],
    ['sin conexión', new ErrorSinConexion(), /No hay conexión a internet/],
  ])('%s: lo dice, conserva lo escrito y deja reintentar', async (_caso, error, mensaje) => {
    mockPost.mockRejectedValueOnce(error);
    const { raiz } = await renderizarPantalla(<Precio />);
    await escribirEn(raiz, 'Cuéntanos cómo es (opcional)', 'Con balcón');
    await pulsar(raiz, 'Ver el precio');
    expect(todo(raiz)).toMatch(mensaje);
    expect(todo(raiz)).not.toContain('Throttler');
    await pulsar(raiz, 'Ver el precio');
    expect(mockPost).toHaveBeenLastCalledWith(RUTA, { descripcion: 'Con balcón' });
    expect(con(raiz, 'precio-con-cifra').length).toBeGreaterThan(0);
  });
});

describe('con cifra', () => {
  it('la cifra, por qué, el tope y que no es un avalúo', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    const textos = textosDe(raiz);
    expect(textos).toEqual(
      expect.arrayContaining([
        'Puedes pedir',
        '$1.850.000',
        'Por qué ese precio',
        '2 unidades tuyas',
        'El máximo para esta vivienda es $2.300.000.',
        NO_ES_AVALUO,
      ]),
    );
  });

  it('la gráfica: banda, sugerido y tope, y todo dicho en palabras', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    for (const pieza of ['banda-usual', 'punto-sugerido', 'raya-tope']) {
      expect(con(raiz, pieza)).toHaveLength(1);
    }
    expect(con(raiz, 'grafica-precio')[0].props.accessibilityLabel).toBe(
      'Sugerido $1.850.000; lo usual: de $1.600.000 a $2.000.000; tope legal $2.300.000',
    );
  });

  it('sin tope: no hay raya y dice por qué, con el camino para arreglarlo', async () => {
    mockPost.mockResolvedValue(
      precioEjemplo({
        tope_legal: {
          aplica: true,
          tope_centavos: null,
          base: null,
          motivo_sin_tope: 'SIN_AVALUO',
          avaluo_anio: null,
          advertencias: [],
        },
      }),
    );
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    expect(con(raiz, 'raya-tope')).toHaveLength(0);
    expect(todo(raiz)).toContain('Falta el avalúo catastral del inmueble.');
    await pulsar(raiz, 'Agregar el avalúo');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/editar',
      params: { id: 'i1' },
    });
  });

  it('usar la cifra: pregunta, guarda SOLO el precio de la unidad y vuelve', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    await pulsar(raiz, 'Usar $1.850.000');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Hoy pides $1.800.000. No cambia ningún contrato.');
    const guardar = botonDe(raiz, 'Sí, usar este precio').props.onPress;
    await act(async () => {
      guardar();
      guardar();
    });
    await esperar();
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/inmuebles/i1/unidades/u1', {
      canon_base_centavos: 185_000_000,
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('cancelar no guarda; si al guardar falla, lo dice y no se va', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    await pulsar(raiz, 'Usar $1.850.000');
    await pulsar(raiz, 'Cancelar');
    expect(mockPatch).not.toHaveBeenCalled();
    mockPatch.mockRejectedValue(new ErrorSinConexion());
    await pulsar(raiz, 'Usar $1.850.000');
    await pulsar(raiz, 'Sí, usar este precio');
    expect(todo(raiz)).toContain('No hay conexión a internet');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('si es el precio que ya tiene, no ofrece cambiarlo', async () => {
    mockPost.mockResolvedValue(precioEjemplo({ sugerido_centavos: 180_000_000 }));
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    expect(textosDe(raiz)).toContain('Es el mismo precio que ya tienes.');
    expect(textosDe(raiz).some((t) => t.startsWith('Usar '))).toBe(false);
  });

  it('«Cambiar los datos» vuelve con lo que ya estaba escrito', async () => {
    const { raiz } = await renderizarPantalla(<Precio />);
    await escribirEn(raiz, 'Cuéntanos cómo es (opcional)', 'Con balcón');
    await pulsar(raiz, 'Ver el precio');
    await pulsar(raiz, 'Cambiar los datos');
    await pulsar(raiz, 'Ver el precio');
    expect(mockPost).toHaveBeenLastCalledWith(RUTA, { descripcion: 'Con balcón' });
  });
});

describe('sin cifra', () => {
  it('no inventa: lo dice, sin gráfica ni «Usar», y ofrece escribir un arriendo parecido', async () => {
    mockPost.mockResolvedValue(precioSinDatos());
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    expect(con(raiz, 'precio-sin-cifra').length).toBeGreaterThan(0);
    expect(textosDe(raiz)).toContain('Todavía no hay arriendos parecidos para comparar.');
    expect(con(raiz, 'grafica-precio')).toHaveLength(0);
    expect(textosDe(raiz).some((t) => t.startsWith('Usar '))).toBe(false);
    await pulsar(raiz, 'Escribir un arriendo parecido');
    expect(con(raiz, 'arriendo-parecido')).toHaveLength(1);
  });

  it('sin área guardada, lleva a completarla', async () => {
    mockPost.mockResolvedValue(
      precioSinDatos({ base: { area_m2: null, comparables_propios: 0, comparables_declarados: 0 } }),
    );
    const { raiz } = await renderizarPantalla(<Precio />);
    await pulsar(raiz, 'Ver el precio');
    await pulsar(raiz, 'Agregar el área');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/editar',
      params: { id: 'i1', unidadId: 'u1' },
    });
  });
});

describe('cuándo se puede', () => {
  it.each(['ACTIVO', 'PROGRAMADO'] as const)(
    'con un contrato %s no se ofrece ni se pide',
    async (estado) => {
      contratos = [contratoListaEjemplo({ unidad_id: 'u1', estado })];
      const { raiz } = await renderizarPantalla(<Precio />);
      expect(textosDe(raiz)).toContain('Esta unidad ya tiene contrato');
      expect(hayBoton(raiz, 'Ver el precio')).toBe(false);
    },
  );

  it('con un contrato ya terminado, sí', async () => {
    contratos = [contratoListaEjemplo({ unidad_id: 'u1', estado: 'VENCIDO' })];
    const { raiz } = await renderizarPantalla(<Precio />);
    expect(hayBoton(raiz, 'Ver el precio')).toBe(true);
  });

  it('una unidad que no existe: "No encontrado"', async () => {
    mockParams = { id: 'i1', unidadId: 'otra' };
    const { raiz } = await renderizarPantalla(<Precio />);
    expect(textosDe(raiz)).toContain('No encontrado');
  });
});
