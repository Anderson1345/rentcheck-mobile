// Detalle del inmueble v6 (RV6, pantalla 24): sus unidades con su estado y quién las tiene, 404 y portada
// expirada. La portada (cambiar, quitar) y eliminar se probaban aquí y ahora viven en Editar: sus pruebas
// siguen en este archivo sobre esa pantalla (picker simulado).
import { Image } from 'expo-image';
import { Alert, Linking } from 'react-native';
import { act } from 'react-test-renderer';

import Editar from '../../app/(arrendador)/inmueble/[id]/editar';
import Detalle from '../../app/(arrendador)/inmueble/[id]/index';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { clavesInmuebles } from '../consultas/inmuebles';
import { clavesPanel } from '../consultas/panel';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { panelEjemplo, unidadOcupacion } from '../pruebas/datosPanel';
import {
  botonDe,
  hayBoton,
  renderizarPantalla as montarConConsultas,
  textosDe,
} from '../pruebas/pantallas';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockDismissTo = jest.fn();
const mockObtener = jest.fn();
const mockSubirFoto = jest.fn();
const mockQuitarFoto = jest.fn();
const mockEliminar = jest.fn();
const mockElegir = jest.fn();
let mockParams: Record<string, string> = {};
const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (c: string) => mockLlavero.get(c) ?? null,
  setItemAsync: async (c: string, v: string) => void mockLlavero.set(c, v),
  deleteItemAsync: async (c: string) => void mockLlavero.delete(c),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    dismissTo: mockDismissTo,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
// Conservamos las props observables sin montar la infraestructura nativa de
// scroll, gestos y modales. El flujo de fotos y su vista previa siguen siendo reales.
jest.mock('react-native', () => {
  const real = jest.requireActual<typeof import('react-native')>('react-native');
  return Object.defineProperties(Object.create(real), {
    Modal: {
      value: ({ visible, children }: import('react-native').ModalProps) =>
        visible ? children : null,
    },
    Pressable: { value: 'Pressable' },
    RefreshControl: { value: 'RefreshControl' },
    ScrollView: { value: 'ScrollView' },
  });
});
jest.mock('expo-image', () => ({ Image: 'ExpoImage' }));
// Se conserva FranjaFoto real. El degradado nativo no participa en la navegación ni la renovación.
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return { LinearGradient: View };
});
jest.mock('../componentes/v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('../api/inmuebles', () => ({
  ...jest.requireActual('../api/inmuebles'),
  obtenerInmueble: (...a: unknown[]) => mockObtener(...a),
  subirFotoPortada: (...a: unknown[]) => mockSubirFoto(...a),
  quitarFotoPortada: (...a: unknown[]) => mockQuitarFoto(...a),
  eliminarInmueble: (...a: unknown[]) => mockEliminar(...a),
}));
let mockSolicitudes: unknown[] = [];
const mockPagos = jest.fn();
jest.mock('../api/pagos', () => ({
  ...jest.requireActual('../api/pagos'),
  listarPagos: (...a: unknown[]) => mockPagos(...a),
}));
// RD3-1: y la lista de contratos (quién ocupa cada unidad). Por defecto, sin contratos.
jest.mock('../api/mantenimiento', () => ({
  ...jest.requireActual('../api/mantenimiento'),
  listarSolicitudes: () => Promise.resolve(mockSolicitudes),
}));
const mockContratos = jest.fn();
jest.mock('../api/contratos', () => ({
  ...jest.requireActual('../api/contratos'),
  listarContratos: (...a: unknown[]) => mockContratos(...a),
}));
// R2-A: el detalle lee el Panel (estado de cada unidad). Por defecto, un Panel sin unidades.
const mockPanel = jest.fn();
jest.mock('../api/panel', () => ({
  ...jest.requireActual('../api/panel'),
  obtenerPanelArrendador: (...a: unknown[]) => mockPanel(...a),
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegir(...a),
}));

const FOTO = { uri: 'file:///cache/nueva.jpg', name: 'portada.jpg', type: 'image/jpeg' as const };
type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];
const montajes: Awaited<ReturnType<typeof montarConConsultas>>[] = [];

// TanStack Query entrega sus notificaciones con setTimeout(0). Avanzamos ese turno
// dentro de act, sin depender de cuánto tarde en despertar un worker de Jest.
const esperar = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });

async function renderizarPantalla(...args: Parameters<typeof montarConConsultas>) {
  const montaje = await montarConConsultas(...args);
  montajes.push(montaje);
  await esperar();
  return montaje;
}
const pulsar = (raiz: Raiz, titulo: string) =>
  act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });
/** Solo fotos: los dibujos de la app no tienen dirección. */
const imagenes = (raiz: Raiz) =>
  raiz.root.findAllByType(Image).filter((n) => typeof n.props.source?.uri === 'string');

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'setImmediate', 'nextTick'] });
  jest.restoreAllMocks();
  for (const m of [
    mockPush,
    mockBack,
    mockReplace,
    mockDismissTo,
    mockObtener,
    mockSubirFoto,
    mockQuitarFoto,
    mockElegir,
    mockEliminar,
  ]) {
    m.mockReset();
  }
  mockParams = { id: 'i1' };
  mockLlavero.clear();
  mockSolicitudes = [];
  mockPagos.mockReset();
  mockPagos.mockResolvedValue([]);
  mockObtener.mockResolvedValue(inmuebleEjemplo());
  mockPanel.mockReset();
  mockPanel.mockResolvedValue(panelEjemplo());
  mockContratos.mockReset();
  mockContratos.mockResolvedValue([]);
});

afterEach(() => {
  act(() => {
    for (const { raiz, cliente } of montajes.splice(0)) {
      raiz.unmount();
      cliente.clear();
    }
  });
  jest.useRealTimers();
});

/** La celda tocable de una unidad. */
const celda = (raiz: Raiz, unidadId: string) =>
  raiz.root.find((n) => n.props.testID === `unidad-${unidadId}` && !!n.props.onPress);
const textosDeCelda = (raiz: Raiz, unidadId: string) =>
  celda(raiz, unidadId)
    .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

const etiquetaDeCelda = (raiz: Raiz, unidadId: string) =>
  raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === `unidad-${unidadId}`).props
    .accessibilityLabel;

describe('Detalle del inmueble', () => {
  it('muestra dirección, ciudad y cuántas unidades, con "Editar"', async () => {
    const { raiz } = await renderizarPantalla(<Detalle />);
    const textos = textosDe(raiz);

    expect(mockObtener).toHaveBeenCalledWith('i1');
    expect(textos).toContain('Calle 45 # 12-30');
    expect(textos).toContain('Bogotá, apartamento');
    expect(hayBoton(raiz, 'Editar')).toBe(true);
    // Los datos, la foto y eliminar viven en Editar.
    expect(hayBoton(raiz, 'Cambiar foto')).toBe(false);
    expect(hayBoton(raiz, 'Eliminar inmueble')).toBe(false);
    expect(
      raiz.root.findAll(
        (n) => /^Volver/.test(String(n.props.accessibilityLabel)) && !!n.props.onPress,
      ).length,
    ).toBeGreaterThan(0);
  });

  it('el estrato y la matrícula siguen a la vista en Editar', async () => {
    const { raiz } = await renderizarPantalla(<Editar />);
    expect(
      raiz.root
        .findAll((n) => typeof n.props.value === 'string')
        .map((n) => n.props.value as string),
    ).toEqual(expect.arrayContaining(['Calle 45 # 12-30', 'Bogotá', '50C-1234567']));
    expect(
      raiz.root.findAll(
        (n) => n.props.accessibilityState?.checked === true && !!n.props.onPress,
      ).length,
    ).toBeGreaterThan(0);
  });

  it('"Editar" abre el formulario de edición de ese inmueble', async () => {
    const { raiz } = await renderizarPantalla(<Detalle />);
    await pulsar(raiz, 'Editar');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/editar',
      params: { id: 'i1' },
    });
  });

  it('"Agregar unidad" abre el formulario de nueva unidad', async () => {
    const { raiz } = await renderizarPantalla(<Detalle />);
    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Agregar unidad' && !!n.props.onPress)
        .props.onPress(),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/nueva',
      params: { id: 'i1' },
    });
  });

  it('"Nuevo contrato" abre el asistente con el inmueble ya elegido', async () => {
    const { raiz } = await renderizarPantalla(<Detalle />);
    await pulsar(raiz, 'Nuevo contrato');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/nuevo',
      params: { inmuebleId: 'i1' },
    });
  });

  it('Arreglos cuenta solo los de sus unidades y abre la lista', async () => {
    const arreglo = (id: string, unidad_id: string, estado: string, urgencia: string) => ({
      id,
      unidad_id,
      estado,
      urgencia,
    });
    mockSolicitudes = [
      arreglo('1', 'u1', 'PENDIENTE', 'ALTO'),
      arreglo('2', 'u1', 'EN_PROCESO', 'BAJO'),
      arreglo('3', 'u1', 'RESUELTO', 'ALTO'),
      arreglo('4', 'de-otro', 'PENDIENTE', 'ALTO'),
    ];
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz)).toContain('2 por hacer, 1 urgente');
    await pulsar(raiz, 'Arreglos');
    expect(mockPush).toHaveBeenCalledWith('/mantenimiento');
  });

  it('sin unidades: lo dice en vez de dejar un hueco', async () => {
    mockObtener.mockResolvedValue(inmuebleEjemplo({ unidades: [] }));
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz)).toContain('Este inmueble aún no tiene unidades.');
  });

  it('404 (inexistente o ajeno): "No encontrado" con botón Volver', async () => {
    mockObtener.mockRejectedValue(
      new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'Not Found' }),
    );
    const { raiz } = await renderizarPantalla(<Detalle />);

    expect(textosDe(raiz)).toContain('No encontrado');
    expect(hayBoton(raiz, 'Editar')).toBe(false);
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('otro error: mensaje por código y Reintentar', async () => {
    mockObtener.mockRejectedValueOnce(
      new ErrorApi({ status: 500, codigo: 'ERROR_INTERNO', mensaje: 'x' }),
    );
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz)).toContain(
      'Ocurrió un error en el servidor. Inténtalo de nuevo en unos minutos.',
    );
    expect(textosDe(raiz)).not.toContain('No encontrado');

    await pulsar(raiz, 'Reintentar');
    await esperar();
    expect(textosDe(raiz)).toContain('Calle 45 # 12-30');
  });

  it('tras crear con la foto fallida avisa cómo reintentar', async () => {
    mockParams = { id: 'i1', foto: 'fallida' };
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz)).toContain(
      'El inmueble quedó guardado, pero la foto no se pudo subir',
    );
    await pulsar(raiz, 'Poner la foto otra vez');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/editar',
      params: { id: 'i1' },
    });
  });

  it('sin ese parámetro no hay aviso', async () => {
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz).join('|')).not.toContain('la foto no se pudo subir');
  });
});

describe('Detalle: una celda por unidad', () => {
  const tres = () =>
    inmuebleEjemplo({
      unidades: [
        unidadEjemplo({ id: 'u1', nombre: 'Apto 101', canon_base_centavos: 120_000_000 }),
        unidadEjemplo({ id: 'u2', nombre: 'Apto 102', canon_base_centavos: 145_000_000 }),
        unidadEjemplo({ id: 'u3', nombre: 'Apto 103', canon_base_centavos: 135_000_000 }),
      ],
    });
  const panelConTres = () =>
    panelEjemplo({
      ocupacion: {
        ...panelEjemplo().ocupacion,
        unidades_detalle: [
          unidadOcupacion('u1', 'i1', 'EN_MORA'),
          { ...unidadOcupacion('u2', 'i1', 'LIBRE'), libre_desde: '2027-03-01' },
          unidadOcupacion('u3', 'i1', 'AL_DIA'),
        ],
      },
      morosos: [
        {
          contrato_id: 'c1',
          unidad: { id: 'u1', nombre: 'Apto 101' },
          inmueble: { id: 'i1', direccion: 'Calle 45 # 12-30' },
          inquilino: { nombre: 'Carlos Ruiz' },
          periodos: 1,
          monto_centavos: 125_000_000,
          dias_mora: 28,
          telefono: null,
          periodos_detalle: [],
          periodo_mas_antiguo: '2031-02-01',
        },
      ],
    });
  const preparar = () => {
    mockObtener.mockResolvedValue(tres());
    mockPanel.mockResolvedValue(panelConTres());
    mockContratos.mockResolvedValue([
      contratoListaEjemplo({
        id: 'c3',
        unidad_id: 'u3',
        unidad: { id: 'u3', nombre: 'Apto 103', tipo: 'APARTAMENTO' },
        inquilino: { id: 'q3', nombre: 'Laura Gómez' },
        canon_centavos: 135_000_000,
        estado: 'ACTIVO',
      }),
    ]);
  };

  it('una celda por unidad, con su nombre, quién la tiene y su estado del Panel', async () => {
    preparar();
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDeCelda(raiz, 'u1')).toEqual(expect.arrayContaining(['Apto 101', 'Debe 1 mes']));
    expect(textosDeCelda(raiz, 'u2')).toEqual(expect.arrayContaining(['Apto 102', 'Libre']));
    expect(textosDeCelda(raiz, 'u3')).toEqual(
      expect.arrayContaining(['Apto 103', 'Laura Gómez', 'Al día']),
    );
    // Lo mismo, de corrido, para el lector de pantalla.
    expect(etiquetaDeCelda(raiz, 'u3')).toBe('Apto 103, Laura Gómez, Al día');
    expect(
      raiz.root.findAll(
        (n) =>
          !!n.props.onPress &&
          /^unidad-/.test(String(n.props.testID)) &&
          /Debe/.test(String(n.props.accessibilityLabel)),
      ),
    ).toHaveLength(1);
  });

  it('un pago enviado se dice en su unidad', async () => {
    preparar();
    mockPagos.mockResolvedValue([{ id: 'p1', contrato: { id: 'c3', unidad: { id: 'u3' } } }]);
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDeCelda(raiz, 'u3')).toContain('Por revisar');
  });

  it('tocar una unidad abre su detalle', async () => {
    preparar();
    const { raiz } = await renderizarPantalla(<Detalle />);
    await act(async () => celda(raiz, 'u3').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]',
      params: { id: 'i1', unidadId: 'u3' },
    });
  });

  it('sin Panel (o sin la unidad en él) no se inventa un estado', async () => {
    mockObtener.mockResolvedValue(tres());
    mockPanel.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz).join(' ')).not.toMatch(/Debe|Atrasado|Al día|empezar|Libre/);
    expect(etiquetaDeCelda(raiz, 'u1')).toBe('Apto 101');
  });

  it('sin contratos (error al pedirlos) se ve igual, solo sin el nombre del inquilino', async () => {
    preparar();
    mockContratos.mockRejectedValue(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDeCelda(raiz, 'u3')).toContain('Al día');
    expect(textosDe(raiz).join(' ')).not.toContain('Laura Gómez');
  });
});

describe('Detalle: portada con URL firmada que expira', () => {
  it('muestra la portada; si la URL ya expiró, refresca el inmueble y usa la URL nueva (sin cuadro roto)', async () => {
    mockObtener
      .mockResolvedValueOnce(inmuebleEjemplo({ foto_portada_url: 'https://firmada/vencida' }))
      .mockResolvedValue(inmuebleEjemplo({ foto_portada_url: 'https://firmada/nueva' }));
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(imagenes(raiz)[0].props.source).toMatchObject({ uri: 'https://firmada/vencida' });

    await act(async () => imagenes(raiz)[0].props.onError({}));
    await esperar();

    expect(mockObtener).toHaveBeenCalledTimes(2);
    expect(imagenes(raiz)).toHaveLength(1);
    expect(imagenes(raiz)[0].props.source).toMatchObject({ uri: 'https://firmada/nueva' });
  });

  it('si el servidor sigue devolviendo una URL que no carga, queda el dibujo y no se repite el refresco', async () => {
    mockObtener.mockResolvedValue(inmuebleEjemplo({ foto_portada_url: 'https://firmada/mala' }));
    const { raiz } = await renderizarPantalla(<Detalle />);

    await act(async () => imagenes(raiz)[0].props.onError({}));
    await esperar();
    // El refresco devolvió la misma URL: la imagen no se reintenta en bucle.
    expect(imagenes(raiz)).toHaveLength(0);
    expect(raiz.root.findAllByType(Image).length).toBeGreaterThan(0);
    expect(mockObtener).toHaveBeenCalledTimes(2);
  });
});

describe('Detalle: la foto que no subió al crear', () => {
  it('el aviso posterior a crear muestra el detalle técnico que llegó por la ruta', async () => {
    mockParams = { id: 'i1', foto: 'fallida', detalle: 'HTTP 415 · ERROR_415' };
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz)).toContain('Detalle técnico: HTTP 415 · ERROR_415');
  });

  it('el detalle de la ruta se sanea otra vez al mostrarlo (nada de URLs ni tokens)', async () => {
    mockParams = {
      id: 'i1',
      foto: 'fallida',
      detalle: 'Sin respuesta · https://x.test/a Bearer secreto',
    };
    const { raiz } = await renderizarPantalla(<Detalle />);
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Detalle técnico: Sin respuesta');
    expect(todo).not.toMatch(/https?:|Bearer|secreto/);
  });

  it('el aviso no sale si el inmueble ya tiene foto', async () => {
    mockParams = { id: 'i1', foto: 'fallida' };
    mockObtener.mockResolvedValue(inmuebleEjemplo({ foto_portada_url: 'https://firmada/nueva' }));
    const { raiz } = await renderizarPantalla(<Detalle />);
    expect(textosDe(raiz).join('|')).not.toContain('la foto no se pudo subir');
  });
});

describe('Editar: cambiar la foto de portada', () => {
  it('"Poner foto" ofrece cámara y galería; al elegir se sube DE INMEDIATO y se refresca', async () => {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubirFoto.mockResolvedValue(inmuebleEjemplo({ foto_portada_url: 'https://firmada/nueva' }));
    const { raiz } = await renderizarPantalla(<Editar />);
    expect(hayBoton(raiz, 'Tomar foto')).toBe(false);

    await pulsar(raiz, 'Poner foto');
    expect(hayBoton(raiz, 'Tomar foto')).toBe(true);
    expect(hayBoton(raiz, 'Elegir de la galería')).toBe(true);

    await pulsar(raiz, 'Elegir de la galería');
    await esperar();

    expect(mockSubirFoto).toHaveBeenCalledTimes(1);
    expect(mockSubirFoto).toHaveBeenCalledWith('i1', FOTO);
    // El detalle se vuelve a pedir tras subir.
    expect(mockObtener.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('mientras sube muestra la vista previa local y "Subiendo foto…"', async () => {
    let terminar!: (v: unknown) => void;
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubirFoto.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Tomar foto');

    expect(imagenes(raiz)[0].props.source).toMatchObject({ uri: FOTO.uri });
    expect(textosDe(raiz)).toContain('Subiendo foto…');

    await act(async () => terminar(inmuebleEjemplo()));
    await esperar();
    expect(textosDe(raiz)).not.toContain('Subiendo foto…');
  });

  it('si la subida falla muestra el error de la foto y deja reintentar con la misma foto', async () => {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubirFoto
      .mockRejectedValueOnce(
        new ErrorApi({ status: 415, codigo: 'ERROR_415', mensaje: 'Tipo no permitido' }),
      )
      .mockResolvedValue(inmuebleEjemplo());
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Elegir de la galería');
    await esperar();

    expect(textosDe(raiz)).toContain('Esa foto no es válida. Usa una imagen JPG o PNG.');

    await pulsar(raiz, 'Reintentar');
    await esperar();
    expect(mockSubirFoto).toHaveBeenCalledTimes(2);
    expect(mockSubirFoto).toHaveBeenLastCalledWith('i1', FOTO);
    expect(textosDe(raiz).join('|')).not.toContain('no es válida');
  });

  it('si el cargador no logra enviar la foto: mensaje nuevo (sin decir que no hay internet) y detalle técnico', async () => {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubirFoto.mockRejectedValue(new ErrorSinConexion(new Error('Network request failed')));
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Elegir de la galería');
    await esperar();

    const textos = textosDe(raiz);
    expect(textos).toContain('No pudimos subir la foto. Revisa tu conexión e inténtalo de nuevo.');
    expect(textos).toContain('Detalle técnico: Sin respuesta · Error: Network request failed');
    expect(textos.join('|')).not.toContain('No hay conexión a internet');
  });

  it('un error del servidor al subir muestra su estado y código como detalle técnico', async () => {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubirFoto.mockRejectedValue(
      new ErrorApi({ status: 413, codigo: 'CARGA_DEMASIADO_GRANDE', mensaje: 'x' }),
    );
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Elegir de la galería');
    await esperar();

    expect(textosDe(raiz)).toContain('Detalle técnico: HTTP 413 · CARGA_DEMASIADO_GRANDE');
  });

  it('sin fallo no hay línea de detalle técnico', async () => {
    const { raiz } = await renderizarPantalla(<Editar />);
    expect(textosDe(raiz).join('|')).not.toContain('Detalle técnico');
  });

  it('permiso de cámara denegado: mensaje en español, no sube nada y la pantalla sigue viva', async () => {
    mockElegir.mockResolvedValue({ tipo: 'denegado', definitivo: false });
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Tomar foto');

    expect(textosDe(raiz).join('|')).toContain('necesita permiso para usar la cámara');
    expect(mockSubirFoto).not.toHaveBeenCalled();
    expect(hayBoton(raiz, 'Guardar cambios')).toBe(true);
  });

  it('permiso denegado para siempre: ofrece abrir los ajustes', async () => {
    mockElegir.mockResolvedValue({ tipo: 'denegado', definitivo: true });
    const abrir = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Tomar foto');
    await pulsar(raiz, 'Abrir ajustes');

    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('cancelar el selector no sube nada ni muestra errores', async () => {
    mockElegir.mockResolvedValue({ tipo: 'cancelada' });
    const { raiz } = await renderizarPantalla(<Editar />);

    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Tomar foto');

    expect(mockSubirFoto).not.toHaveBeenCalled();
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'alert')).toHaveLength(0);
  });
});

describe('Editar: quitar la foto de portada', () => {
  const conFoto = inmuebleEjemplo({ foto_portada_url: 'https://firmada/portada.jpg' });
  const sinFoto = inmuebleEjemplo();

  it('sin portada no ofrece quitarla', async () => {
    const { raiz } = await renderizarPantalla(<Editar />);
    expect(hayBoton(raiz, 'Quitar foto')).toBe(false);
    expect(hayBoton(raiz, 'Poner foto')).toBe(true);
  });

  it('pide confirmación y cancelar conserva la foto sin enviar DELETE', async () => {
    mockObtener.mockResolvedValue(conFoto);
    const { raiz } = await renderizarPantalla(<Editar />);
    await pulsar(raiz, 'Quitar foto');
    expect(textosDe(raiz)).toContain('¿Quitar la foto de portada?');
    expect(mockQuitarFoto).not.toHaveBeenCalled();
    await pulsar(raiz, 'Cancelar');
    expect(mockQuitarFoto).not.toHaveBeenCalled();
    expect(imagenes(raiz).some((i) => i.props.source?.uri === conFoto.foto_portada_url)).toBe(true);
  });

  it('confirma una sola vez, refresca detalle, lista y panel, y muestra el respaldo', async () => {
    mockObtener.mockResolvedValue(conFoto);
    let terminar!: (inmueble: typeof sinFoto) => void;
    mockQuitarFoto.mockReturnValue(new Promise((r) => { terminar = r; }));
    const { raiz, cliente } = await renderizarPantalla(<Editar />);
    cliente.setQueryData(clavesInmuebles.lista, [conFoto]);
    cliente.setQueryData(clavesPanel.todos, panelEjemplo());
    await pulsar(raiz, 'Quitar foto');
    const confirmar = botonDe(raiz, 'Sí, quitar foto').props.onPress;
    await act(async () => {
      confirmar();
      confirmar();
    });
    await esperar();
    expect(mockQuitarFoto).toHaveBeenCalledTimes(1);
    expect(mockQuitarFoto).toHaveBeenCalledWith('i1');
    expect(textosDe(raiz)).toContain('Quitando foto…');
    expect(imagenes(raiz).some((i) => i.props.source?.uri === conFoto.foto_portada_url)).toBe(true);

    mockObtener.mockResolvedValue(sinFoto);
    await act(async () => terminar(sinFoto));
    await esperar();
    expect(mockObtener).toHaveBeenCalledTimes(2);
    expect(cliente.getQueryState(clavesPanel.todos)?.isInvalidated).toBe(true);
    expect(cliente.getQueryData(clavesInmuebles.lista)).toEqual([sinFoto]);
    expect(cliente.getQueryState(clavesInmuebles.lista)?.isInvalidated).toBe(true);
    expect(hayBoton(raiz, 'Quitar foto')).toBe(false);
    expect(imagenes(raiz).some((i) => i.props.source?.uri === conFoto.foto_portada_url)).toBe(false);
    expect(hayBoton(raiz, 'Poner foto')).toBe(true);
  });

  it('si falla conserva la portada y muestra el mensaje por código', async () => {
    mockObtener.mockResolvedValue(conFoto);
    mockQuitarFoto.mockRejectedValue(new ErrorApi({
      status: 403, codigo: 'PROHIBIDO', mensaje: 'forbidden',
    }));
    const { raiz } = await renderizarPantalla(<Editar />);
    await pulsar(raiz, 'Quitar foto');
    await pulsar(raiz, 'Sí, quitar foto');
    await esperar();
    expect(textosDe(raiz)).toContain('No tienes permiso para hacer esto.');
    expect(imagenes(raiz).some((i) => i.props.source?.uri === conFoto.foto_portada_url)).toBe(true);
    expect(hayBoton(raiz, 'Quitar foto')).toBe(true);
  });
});

describe('Editar: eliminar inmueble', () => {
  const confirmar = async (raiz: Raiz, alerta: jest.SpyInstance) => {
    await pulsar(raiz, 'Eliminar inmueble');
    await act(async () => alerta.mock.calls[0][2][1].onPress());
    await esperar();
  };

  it('pide confirmación explicando que no se puede deshacer; cancelar no borra', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz } = await renderizarPantalla(<Editar />);
    await pulsar(raiz, 'Eliminar inmueble');
    expect(alerta.mock.calls[0][0]).toBe('Eliminar inmueble');
    expect(alerta.mock.calls[0][1]).toContain('no se puede deshacer');
    expect(mockEliminar).not.toHaveBeenCalled();
  });

  it('con unidades explica que primero deben eliminarse (incluida la principal)', async () => {
    const { raiz } = await renderizarPantalla(<Editar />);
    expect(textosDe(raiz).join(' ')).toContain(
      'primero elimina sus unidades (incluida la unidad principal)',
    );
  });

  it('al confirmar: elimina, NO vuelve a pedir el detalle (evita el 404) y vuelve a Inmuebles', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockObtener.mockResolvedValue(inmuebleEjemplo({ unidades: [] }));
    const { raiz } = await renderizarPantalla(<Editar />);
    const pedidos = mockObtener.mock.calls.length;

    await confirmar(raiz, alerta);

    expect(mockEliminar).toHaveBeenCalledWith('i1');
    expect(mockObtener.mock.calls.length).toBe(pedidos);
    expect(mockDismissTo).toHaveBeenCalledWith('/inmuebles');
  });

  it.each([
    [
      new ErrorApi({
        status: 409,
        codigo: 'CONFLICTO',
        mensaje: 'No se puede eliminar: este inmueble tiene unidades asociadas, elimínalas primero',
      }),
      'No se puede eliminar: este inmueble tiene unidades asociadas, elimínalas primero',
    ],
    [
      new ErrorApi({ status: 409, codigo: 'INMUEBLE_CON_DOCUMENTOS', mensaje: 'texto' }),
      'Este inmueble tiene documentos y no se puede eliminar.',
    ],
  ])('409: muestra el mensaje, no navega y la pantalla sigue ahí', async (error, mensaje) => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockEliminar.mockRejectedValue(error);
    const { raiz } = await renderizarPantalla(<Editar />);

    await confirmar(raiz, alerta);

    expect(textosDe(raiz)).toContain(mensaje);
    expect(mockDismissTo).not.toHaveBeenCalled();
    expect(hayBoton(raiz, 'Eliminar inmueble')).toBe(true);
  });
});
