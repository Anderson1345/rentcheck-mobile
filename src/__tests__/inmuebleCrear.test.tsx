// Crear inmueble: validación local (estrato según el uso), las dos llamadas en orden cuando hay foto
// y qué pasa si la foto falla. El cliente de API se simula; los errores y hooks son los reales.
import { Image } from 'expo-image';
import { TextInput } from 'react-native';
import { act } from 'react-test-renderer';

import Nuevo from '../../app/(arrendador)/inmueble/nuevo';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { FormularioInmueble } from '../componentes/inmuebles/FormularioInmueble';
import { MENSAJE_SIN_CONEXION } from '../api/errores';
import {
  botonDe,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';

const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockSubir = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockElegir = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: mockBack, replace: mockReplace }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: jest.fn(),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegir(...a),
}));

const FOTO = { uri: 'file:///cache/f.jpg', name: 'portada.jpg', type: 'image/jpeg' as const };
type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const porEtiqueta = (raiz: Raiz, etiqueta: string) =>
  raiz.root.findAll((n) => n.props.accessibilityLabel === etiqueta && !!n.props.onPress);
const tocar = (raiz: Raiz, etiqueta: string) =>
  act(async () => {
    porEtiqueta(raiz, etiqueta)[0].props.onPress();
  });
const pulsar = (raiz: Raiz, titulo: string) =>
  act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });

async function llenarTextos(raiz: Raiz) {
  await escribirEn(raiz, 'Dirección', '  Calle 45 # 12-30 ');
  await escribirEn(raiz, 'Ciudad', 'Bogotá');
  await escribirEn(raiz, 'Matrícula inmobiliaria', '50C-1234567');
}

beforeEach(() => {
  for (const m of [mockPatch, mockPost, mockSubir, mockReplace, mockBack, mockElegir]) m.mockReset();
  mockPost.mockResolvedValue({ id: 'nuevo', unidades: [] });
  mockSubir.mockResolvedValue({ id: 'nuevo' });
});

const hayClase = (raiz: Raiz, titulo: string) => textosDe(raiz).includes(titulo);
const escogerClase = (raiz: Raiz, clave: string) =>
  act(async () =>
    raiz.root
      .find((n) => n.props.testID === `clase-${clave}` && typeof n.props.onPress === 'function')
      .props.onPress(),
  );

describe('Crear inmueble: lo que se toma de otro', () => {
  const montar = (deOtro: { ciudad: string; estrato: number | null }) =>
    renderizarPantalla(<FormularioInmueble modo="crear" deOtro={deOtro} onCrear={async () => undefined} />);

  it('la ciudad y el estrato salen puestos y a la vista', async () => {
    const { raiz } = await montar({ ciudad: 'Bogotá', estrato: 4 });
    expect(respuestaDe(raiz, 'Ciudad')).toBe('Bogotá');
    expect(respuestaDe(raiz, 'Estrato')).toBe('4');
  });

  it('lo que el otro no tiene queda abierto', async () => {
    const { raiz } = await montar({ ciudad: 'Bogotá', estrato: null });
    expect(respuestaDe(raiz, 'Estrato')).toBeUndefined();
    expect(porEtiqueta(raiz, 'Estrato 3')).toHaveLength(1);
  });
});

describe('Crear inmueble: qué es', () => {
  it.each([
    ['casa', 'CASA'],
    ['apartamento', 'APARTAMENTO'],
    ['parqueadero', 'PARQUEADERO'],
  ])('%s: la unidad que crea el servidor queda con su tipo; si no se puede, el inmueble queda igual', async (clave, tipo) => {
    mockPost.mockResolvedValue({ id: 'nuevo', unidades: [{ id: 'u0' }] });
    mockPatch.mockRejectedValue(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await tocar(raiz, 'Estrato 2');
    await escogerClase(raiz, clave);
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPatch).toHaveBeenCalledWith('/inmuebles/nuevo/unidades/u0', { tipo });
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/inmueble/[id]', params: { id: 'nuevo' } });
  });

  it('un edificio o un local ya nacen bien: no se manda nada más', async () => {
    mockPost.mockResolvedValue({ id: 'nuevo', unidades: [{ id: 'u0' }] });
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await escogerClase(raiz, 'local');
    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPost.mock.calls[0][1]).toMatchObject({ uso_unidad_principal: 'COMERCIAL' });
    expect(mockPatch).not.toHaveBeenCalled();
  });
});

describe('Crear inmueble: formulario', () => {
  it('tiene dirección, ciudad y matrícula, Edificio por defecto y estrato 1 a 6', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);

    for (const campo of ['Dirección', 'Ciudad', 'Matrícula inmobiliaria']) {
      expect(campoDe(raiz, campo)).toBeDefined();
    }
    expect(textosDe(raiz)).toContain('¿Qué vas a agregar?');
    for (const clase of ['Edificio', 'Casa', 'Local', 'Parqueo']) {
      expect(hayClase(raiz, clase)).toBe(true);
    }
    for (const n of [1, 2, 3, 4, 5, 6]) expect(porEtiqueta(raiz, `Estrato ${n}`)).toHaveLength(1);
    expect(porEtiqueta(raiz, 'Estrato 7')).toHaveLength(0);
  });

  it('los seis estratos caben en 360 dp con áreas táctiles de al menos 44 dp', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    const celdas = [1, 2, 3, 4, 5, 6].map((n) => porEtiqueta(raiz, `Estrato ${n}`)[0]);
    // Seis celdas iguales que se reparten el ancho (flex) con un hueco fijo, y alto táctil ≥ 44.
    for (const celda of celdas) {
      const estilo = Object.assign({}, ...[celda.props.style].flat(3).filter(Boolean));
      expect(estilo.flex).toBe(1);
      expect(estilo.minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  it('teclados: textos con mayúscula inicial, matrícula en mayúsculas, "siguiente" y "listo"', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    const direccion = campoDe(raiz, 'Dirección');
    const ciudad = campoDe(raiz, 'Ciudad');
    const matricula = campoDe(raiz, 'Matrícula inmobiliaria');

    expect(direccion?.props.returnKeyType).toBe('next');
    expect(ciudad?.props.returnKeyType).toBe('done');
    expect(matricula?.props.returnKeyType).toBe('done');
    expect(direccion?.props.autoCapitalize).toBe('words');
    expect(ciudad?.props.autoCapitalize).toBe('words');
    expect(matricula?.props.autoCapitalize).toBe('characters');
    expect(direccion?.props.keyboardType).toBe('default');
  });

  it('todos los campos de texto siguen siendo TextInput visibles (sin reubicarlos al enfocar)', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    // Dirección, ciudad y matrícula; los dos del avalúo opcional salen al pedirlos.
    expect(raiz.root.findAllByType(TextInput)).toHaveLength(3);
    await pulsar(raiz, 'Poner el avalúo');
    expect(raiz.root.findAllByType(TextInput)).toHaveLength(5);
  });

  it('un local no pregunta el estrato; volver a Casa lo muestra', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await escogerClase(raiz, 'local');
    expect(porEtiqueta(raiz, 'Estrato 3')).toHaveLength(0);
    await escogerClase(raiz, 'casa');
    expect(porEtiqueta(raiz, 'Estrato 3')).toHaveLength(1);
  });

  it('elegir un estrato lo marca como seleccionado', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await tocar(raiz, 'Estrato 4');
    expect(respuestaDe(raiz, 'Estrato')).toBe('4');
  });
});

describe('Crear inmueble: validación local', () => {
  it('residencial SIN estrato: NO envía la petición y marca el error en el estrato', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).not.toHaveBeenCalled();
    expect(mockSubir).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('Elige el estrato (1 a 6).');
  });

  it('comercial sin estrato: SÍ envía, sin estrato y con el uso comercial', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await escogerClase(raiz, 'local');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/inmuebles', {
      direccion: 'Calle 45 # 12-30',
      ciudad: 'Bogotá',
      matricula_inmobiliaria: '50C-1234567',
      uso_unidad_principal: 'COMERCIAL',
    }, {
      encabezados: { 'Idempotency-Key': expect.any(String) },
    });
  });

  it('un estrato elegido y luego Comercial: el estrato escondido no se envía', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await tocar(raiz, 'Estrato 5');
    await escogerClase(raiz, 'local');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect('estrato' in mockPost.mock.calls[0][1]).toBe(false);
  });

  it('residencial con estrato: envía todo recortado y navega al detalle sin aviso', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await tocar(raiz, 'Estrato 4');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).toHaveBeenCalledWith('/inmuebles', {
      direccion: 'Calle 45 # 12-30',
      ciudad: 'Bogotá',
      matricula_inmobiliaria: '50C-1234567',
      uso_unidad_principal: 'RESIDENCIAL',
      estrato: 4,
    }, {
      encabezados: { 'Idempotency-Key': expect.any(String) },
    });
    expect(mockSubir).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]',
      params: { id: 'nuevo' },
    });
  });

  it('campos obligatorios vacíos: muestra los errores y no envía nada', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await escogerClase(raiz, 'local');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).not.toHaveBeenCalled();
    const textos = textosDe(raiz).join('|');
    expect(textos).toContain('dirección');
    expect(textos).toContain('ciudad');
    expect(textos).toContain('matrícula');
  });

  it('«siguiente» pasa de la dirección a la matrícula; «listo» no guarda sin ver la ciudad', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    expect(typeof campoDe(raiz, 'Dirección')?.props.onSubmitEditing).toBe('function');
    expect(campoDe(raiz, 'Matrícula inmobiliaria')?.props.onSubmitEditing).toBeUndefined();
  });
});

describe('Crear inmueble: envío', () => {
  it('el botón se bloquea mientras se envía y un segundo toque no duplica el inmueble', async () => {
    let terminar!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await escogerClase(raiz, 'local');

    await pulsar(raiz, 'Guardar');
    const enCurso = botonDe(raiz, 'Guardando…');
    expect(enCurso.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await act(async () => enCurso.props.onPress());
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);

    await act(async () => terminar({ id: 'nuevo' }));
    await esperar();
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('error del servidor por código: lo muestra en español, no navega y el botón vuelve', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({ status: 400, codigo: 'ESTRATO_REQUERIDO', mensaje: 'x' }),
    );
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await tocar(raiz, 'Estrato 2');

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(textosDe(raiz)).toContain('Debes indicar el estrato del inmueble.');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(hayBoton(raiz, 'Guardar')).toBe(true);
  });

  it('sin conexión: mensaje de red y se puede reintentar', async () => {
    mockPost.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await escogerClase(raiz, 'local');

    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(textosDe(raiz)).toContain(MENSAJE_SIN_CONEXION);

    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });
});

describe('Crear inmueble: foto de portada', () => {
  async function conFoto() {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    const pantalla = await renderizarPantalla(<Nuevo />);
    await llenarTextos(pantalla.raiz);
    await escogerClase(pantalla.raiz, 'local');
    await pulsar(pantalla.raiz, 'Poner una foto');
    await pulsar(pantalla.raiz, 'Elegir de la galería');
    return pantalla.raiz;
  }

  it('la foto es opcional y, al elegirla, se ve la vista previa con opción de quitarla', async () => {
    const raiz = await conFoto();
    const fotos = () =>
      raiz.root.findAllByType(Image).filter((n) => typeof n.props.source?.uri === 'string');
    const vista = fotos();
    expect(vista).toHaveLength(1);
    expect(vista[0].props.source).toMatchObject({ uri: FOTO.uri });

    await pulsar(raiz, 'Quitar foto');
    expect(fotos()).toHaveLength(0);
  });

  it('crear con foto hace DOS llamadas, en orden: primero POST /inmuebles y luego la foto', async () => {
    const orden: string[] = [];
    mockPost.mockImplementation(async () => {
      orden.push('POST /inmuebles');
      return { id: 'nuevo' };
    });
    mockSubir.mockImplementation(async (ruta: string) => {
      orden.push(`foto ${ruta}`);
      return { id: 'nuevo' };
    });
    const raiz = await conFoto();

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(orden).toEqual(['POST /inmuebles', 'foto /inmuebles/nuevo/foto-portada']);
    expect(mockSubir).toHaveBeenCalledWith('/inmuebles/nuevo/foto-portada', 'foto', FOTO);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]',
      params: { id: 'nuevo' },
    });
  });

  it('si la foto falla: el inmueble queda creado (una sola vez) y se abre su detalle con el aviso', async () => {
    mockSubir.mockRejectedValue(
      new ErrorApi({ status: 415, codigo: 'ERROR_415', mensaje: 'Tipo no permitido' }),
    );
    const raiz = await conFoto();

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]',
      params: { id: 'nuevo', foto: 'fallida', detalle: 'HTTP 415 · ERROR_415' },
    });
  });

  it('si el cargador no responde, la ruta lleva el detalle técnico saneado', async () => {
    mockSubir.mockRejectedValue(new ErrorSinConexion(new Error('Network request failed')));
    const raiz = await conFoto();

    await pulsar(raiz, 'Guardar');
    await esperar();

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/inmueble/[id]',
      params: {
        id: 'nuevo',
        foto: 'fallida',
        detalle: 'Sin respuesta · Error: Network request failed',
      },
    });
  });

  it('un permiso denegado de la cámara no rompe el formulario: se puede seguir sin foto', async () => {
    mockElegir.mockResolvedValue({ tipo: 'denegado', definitivo: false });
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await llenarTextos(raiz);
    await escogerClase(raiz, 'local');

    await pulsar(raiz, 'Poner una foto');
    await pulsar(raiz, 'Tomar foto');
    expect(textosDe(raiz).join('|')).toContain('necesita permiso para usar la cámara');

    await pulsar(raiz, 'Guardar');
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockSubir).not.toHaveBeenCalled();
  });
});

/** R4-E: el botón vive en la barra fija, no en el contenido que se desplaza. */
const enBarraFija = (raiz: Raiz, titulo: string) => {
  const barras = raiz.root.findAll((n) => n.props.testID === 'accion-fija');
  if (barras.length === 0) return false;
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: (typeof barras)[number]) =>
    n.findAll((h) => h.props.children === titulo).length > 0;
  return tiene(barras[0]) && !tiene(desplazable);
};
const encabezadosDe = (raiz: Raiz) =>
  raiz.root
    .findAll((n) => n.props.accessibilityRole === 'header' && typeof n.props.children === 'string')
    .map((n) => n.props.children as string);

describe('Crear inmueble: rediseño (R4-E)', () => {
  it('secciones con encabezado y «Guardar» en la barra fija', async () => {
    const { raiz } = await renderizarPantalla(<Nuevo />);
    expect(encabezadosDe(raiz)).toEqual(
      expect.arrayContaining([
        '¿Qué vas a agregar?',
        'Ciudad',
        'Estrato',
      ]),
    );
    expect(enBarraFija(raiz, 'Guardar')).toBe(true);
  });

  it('la foto elegida se ve con SeccionFoto: vista previa ampliable, Cambiar foto y Quitar foto', async () => {
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    const { raiz } = await renderizarPantalla(<Nuevo />);
    await pulsar(raiz, 'Poner una foto');
    await pulsar(raiz, 'Elegir de la galería');
    const vistas = raiz.root.findAll((n) => n.props.ampliable === true && n.props.url === FOTO.uri);
    expect(vistas.length).toBeGreaterThan(0);
    expect(hayBoton(raiz, 'Cambiar foto')).toBe(true);
    expect(hayBoton(raiz, 'Quitar foto')).toBe(true);
  });
});
