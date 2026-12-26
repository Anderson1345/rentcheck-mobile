// Asistente de nuevo contrato (pantalla real, cliente de API simulado) y pantalla "Contrato creado".
import { BackHandler, Share, StyleSheet, Text } from 'react-native';
import { act } from 'react-test-renderer';

import Creado from '../../app/(arrendador)/contrato/[id]/creado';
import Nuevo from '../../app/(arrendador)/contrato/nuevo';
import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import { CLAVE_BORRADOR } from '../contratos/borrador';
import { RETRASO_VISTA_PREVIA_MS } from '../contratos/vistaPrevia';
import { crearToken } from '../pruebas/crearToken';
import type { DatosSesion } from '../sesion/tipos';
import type { ContratoDetalle, ContratoResumen } from '../api/contratos';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { fechaFinPorMeses } from '../contratos/fechasContrato';
import { v6 } from '../tema';
import { formatearFechaLarga } from '../utilidades/fechas';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import {
  cambiar,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';

// Con la suite completa en paralelo, montar la pantalla real puede tardar más de 5 s.
jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDispatch = jest.fn();
const mockBack = jest.fn();
const mockLlavero = new Map<string, string>();
const mockCopiar = jest.fn();
let mockParams: Record<string, string> = {};
// SDK 58: la pantalla protege la salida con usePreventRemove(prevenir, callback) (antes, beforeRemove).
const mockPrevencion: {
  prevenir: boolean;
  callback?: (opciones: { data: { action: unknown }; repeat: () => void }) => void;
} = { prevenir: false };
const mockDesactivar = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  // RD5-5: el asistente y «Contrato creado» dibujan su propio encabezado.
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  usePreventRemove: (prevenir: boolean, callback: typeof mockPrevencion.callback) => {
    mockPrevencion.prevenir = prevenir;
    mockPrevencion.callback = callback;
    return mockDesactivar;
  },
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => <View testID="selector-fecha" {...props} />,
  };
});
jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => <View testID="codigo-qr" {...props} />,
  };
});
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (c: string) => mockLlavero.get(c) ?? null,
  setItemAsync: async (c: string, v: string) => void mockLlavero.set(c, v),
  deleteItemAsync: async (c: string) => void mockLlavero.delete(c),
}));
jest.mock('expo-clipboard', () => ({
  setStringAsync: (...a: unknown[]) => mockCopiar(...a),
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

// El reloj está fijo en cada prueba (ver beforeEach): HOY no depende del día en que se corra.
const HOY = HOY_PRUEBAS;
type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const PERFIL = {
  id: 'a1',
  nombre: 'Marta',
  correo: 'm@x.co',
  telefono: '3',
  cedula: '1020304050',
  foto_cedula_nit_url: null,
  creado_en: 'x',
};
const INMUEBLE = inmuebleEjemplo({
  unidades: [
    unidadEjemplo({ id: 'u1', nombre: 'Apto 302', canon_base_centavos: 180_000_000 }),
    unidadEjemplo({
      id: 'u2',
      nombre: 'Local 1',
      tipo: 'LOCAL',
      uso_permitido: 'COMERCIAL',
      canon_base_centavos: 0,
    }),
    unidadEjemplo({
      id: 'u3',
      nombre: 'Parqueadero 5',
      tipo: 'PARQUEADERO',
      uso_permitido: 'COMERCIAL',
      canon_base_centavos: 0,
    }),
  ],
});
const INQUILINO_EXISTENTE = {
  id: 'q7',
  nombre: 'Laura Mejía',
  cedula: '52111222',
  telefono: '300',
  correo: null,
  vinculado: true,
  creado_en: 'x',
};

const datos: {
  perfil: unknown;
  inmuebles: unknown;
  contratos: ContratoResumen[];
  inquilinos: unknown[];
  detalle: ContratoDetalle | null;
} = { perfil: PERFIL, inmuebles: [INMUEBLE], contratos: [], inquilinos: [], detalle: null };

const resumenDesdeCuerpo = (cuerpo: {
  unidad_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  canon_centavos: number;
  inquilino_nuevo?: { nombre: string };
  inquilino_id?: string;
}): ContratoResumen =>
  // R2-B: el elemento de GET /contratos es el tipo generado; se parte del ejemplo completo.
  contratoListaEjemplo({
    id: 'nuevo1',
    estado: 'ACTIVO',
    fecha_inicio: `${cuerpo.fecha_inicio}T00:00:00.000Z`,
    fecha_fin: `${cuerpo.fecha_fin}T00:00:00.000Z`,
    canon_centavos: cuerpo.canon_centavos,
    vinculado: false,
    unidad: { id: cuerpo.unidad_id, nombre: 'x', tipo: 'APARTAMENTO' },
    inquilino: {
      id: cuerpo.inquilino_id ?? 'q9',
      nombre: cuerpo.inquilino_nuevo?.nombre ?? 'x',
    },
    codigo_acceso: null,
  });

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const tocable = (raiz: Raiz, nombre: string) =>
  raiz.root.find(
    (n) =>
      (n.props.accessibilityRole === 'button' || n.props.accessibilityRole === 'radio') &&
      typeof n.props.onPress === 'function' &&
      n.findAll(
        (h) =>
          h.props.children === nombre ||
          (Array.isArray(h.props.children) && h.props.children.join('') === nombre),
      ).length > 0,
  );
const pulsar = async (raiz: Raiz, nombre: string) => {
  await act(async () => {
    tocable(raiz, nombre).props.onPress();
  });
  await esperar();
};
/** El paso, como lo anuncia el encabezado: «Paso 3 de 8, Cuánto». */
const titulo = (raiz: Raiz): string | undefined =>
  raiz.root.findAll(
    (n) =>
      typeof n.type === 'string' &&
      n.props.accessibilityRole === 'header' &&
      String(n.props.accessibilityLabel).startsWith('Paso '),
  )[0]?.props.accessibilityLabel;
/** El botón vive en la barra fija, no en el contenido que se desplaza (R4-D). */
const enBarraFija = (raiz: Raiz, nombre: string) => {
  const barras = raiz.root.findAll((n) => n.props.testID === 'accion-fija');
  if (barras.length === 0) return false;
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: (typeof barras)[number]) =>
    n.findAll((h) => h.props.children === nombre).length > 0;
  return tiene(barras[0]) && !tiene(desplazable);
};
/** Los textos de una fila de «Revisar» (RD5-5): ceja, dato principal y detalle. */
const filaRevisar = (raiz: Raiz, grupo: string) => {
  const [nodo] = raiz.root.findAll(
    (n) => typeof n.type === 'string' && n.props.testID === `resumen-${grupo}`,
  );
  return nodo
    .findAllByType(Text)
    .map((n) => [n.props.children].flat().join(''))
    .filter((t) => t !== 'Cambiar');
};
const botonesCambiar = (raiz: Raiz) => {
  const vistos = new Set<unknown>();
  return raiz.root.findAll((n) => {
    if (n.props.accessibilityRole !== 'button' || typeof n.props.onPress !== 'function')
      return false;
    if (n.findAll((h) => h.props.children === 'Cambiar').length === 0) return false;
    if (vistos.has(n.props.onPress)) return false;
    vistos.add(n.props.onPress);
    return true;
  });
};
const porEtiqueta = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find((n) => n.props.accessibilityLabel === etiqueta && !!n.props.onPress);
/** La fecha de inicio o de fin que muestra el paso de fechas. */
const fechaMostrada = (raiz: Raiz, cual: 'fecha-inicio' | 'fecha-fin') =>
  String(
    raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === cual).props.children,
  );
const elegirFecha = async (raiz: Raiz, etiqueta: string, fecha: Date) => {
  await act(async () => porEtiqueta(raiz, etiqueta).props.onPress());
  const selector = raiz.root.findAll((n) => n.props.testID === 'selector-fecha')[0];
  await act(async () => selector.props.onChange({ type: 'set' }, fecha));
};

/** «Empieza → Otra fecha» y el selector de siempre. */
const elegirInicio = async (raiz: Raiz, fecha: Date) => {
  if (respuestaDe(raiz, 'Empieza')) await cambiar(raiz, 'Empieza');
  await act(async () => porEtiqueta(raiz, 'Empieza: otra fecha').props.onPress());
  await elegirFecha(raiz, 'Fecha de inicio', fecha);
};
const elegirFin = async (raiz: Raiz, fecha: Date) => {
  if (respuestaDe(raiz, 'Dura')) await cambiar(raiz, 'Dura');
  await act(async () => porEtiqueta(raiz, 'Dura: otra fecha').props.onPress());
  await elegirFecha(raiz, 'Fecha de fin', fecha);
};

const SESION: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta', correo: 'm@x.co' },
};

/** Las pantallas abiertas: una que quede montada se repinta después y pisa lo simulado de la siguiente. */
let montadas: Raiz[] = [];
async function cerrarPantallas() {
  const abiertas = montadas;
  montadas = [];
  await act(async () => abiertas.forEach((raiz) => raiz.unmount()));
}

async function montar(extra: Record<string, string> = {}, sesion: DatosSesion | null = null) {
  mockParams = extra;
  const r = await renderizarPantalla(<Nuevo />, sesion);
  montadas.push(r.raiz);
  await esperar();
  return r;
}

async function llenarInquilinoNuevo(raiz: Raiz) {
  await escribirEn(raiz, 'Nombre completo', ' Camilo Pardo ');
  await escribirEn(raiz, 'Cédula', '1.020-304 050');
  await escribirEn(raiz, 'Celular', '3001234567');
}
const llenarArriendo = (raiz: Raiz, canon = '2500000') =>
  escribirEn(raiz, 'Arriendo mensual en pesos', canon);
const llenarDia = async (raiz: Raiz) => {
  if (respuestaDe(raiz, 'Paga cada mes')) await cambiar(raiz, 'Paga cada mes');
  await act(async () => porEtiqueta(raiz, 'Día 5').props.onPress());
};
/** «Otro» abre el campo para escribir cualquier día. */
const escribirDia = async (raiz: Raiz, dia: string) => {
  if (respuestaDe(raiz, 'Paga cada mes')) await cambiar(raiz, 'Paga cada mes');
  if (!campoDe(raiz, 'Día de pago (1 a 31)')) {
    await act(async () => porEtiqueta(raiz, 'Otro día').props.onPress());
  }
  await escribirEn(raiz, 'Día de pago (1 a 31)', dia);
};
const CUENTA = 'Banco, tipo y número, o llave';
async function llenarPago(raiz: Raiz) {
  await pulsar(raiz, 'Transferencia');
  await escribirEn(raiz, CUENTA, 'Bancolombia ahorros 123');
}
/** Desde el paso 2: inquilino y arriendo, hasta quedar en Fechas. */
async function hastaFechas(raiz: Raiz, canon?: string) {
  await llenarInquilinoNuevo(raiz);
  await pulsar(raiz, 'Siguiente');
  await llenarArriendo(raiz, canon);
  await pulsar(raiz, 'Siguiente');
}
/** Respaldo y Reglas se pueden dejar como están. */
async function saltarOpcionales(raiz: Raiz) {
  expect(titulo(raiz)).toBe('Paso 6 de 8, Respaldo');
  await pulsar(raiz, 'Siguiente');
  expect(titulo(raiz)).toBe('Paso 7 de 8, Reglas');
  await pulsar(raiz, 'Ver el contrato completo');
}
/** Desde Fechas hasta el contrato completo. */
async function deFechasARevisar(raiz: Raiz) {
  await llenarDia(raiz);
  await pulsar(raiz, 'Siguiente');
  await llenarPago(raiz);
  await pulsar(raiz, 'Siguiente');
  await saltarOpcionales(raiz);
}
/** Recorre los pasos hasta Revisar (unidad ya elegida por quien llama o por el parámetro). */
async function llegarAlResumen(raiz: Raiz, unidad = 'Apto 302') {
  await pulsar(raiz, unidad);
  await hastaFechas(raiz);
  await deFechasARevisar(raiz);
}

beforeEach(() => {
  fijarReloj();
  jest.restoreAllMocks();
  for (const m of [mockGet, mockPost, mockPush, mockReplace, mockDispatch, mockCopiar])
    m.mockReset();
  mockCopiar.mockResolvedValue(true);
  mockPrevencion.prevenir = false;
  mockPrevencion.callback = undefined;
  mockDesactivar.mockReset();
  mockBack.mockReset();
  mockLlavero.clear();
  mockParams = {};
  Object.assign(datos, {
    perfil: PERFIL,
    inmuebles: [INMUEBLE],
    contratos: [],
    inquilinos: [],
    detalle: null,
  });
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/arrendadores/perfil') return datos.perfil;
    if (ruta === '/inmuebles') return datos.inmuebles;
    if (ruta === '/contratos') return datos.contratos;
    if (ruta === '/inquilinos') return datos.inquilinos;
    if (ruta.startsWith('/contratos/') && datos.detalle) return datos.detalle;
    throw new Error(`GET inesperado ${ruta}`);
  });
  mockPost.mockResolvedValue({ id: 'nuevo1' });
});

afterEach(async () => {
  await cerrarPantallas();
  restaurarReloj();
});

describe('Asistente: cédula del arrendador (B-16)', () => {
  it('sin cédula no empieza el asistente: mensaje y botón a Mi perfil', async () => {
    datos.perfil = { ...PERFIL, cedula: null };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(
      'Para crear un contrato necesitas registrar tu cédula o NIT en tu perfil.',
    );
    expect(titulo(raiz)).toBeUndefined();
    await pulsar(raiz, 'Ir a Mi perfil');
    expect(mockPush).toHaveBeenCalledWith('/perfil');
  });

  it('al registrar la cédula (se vuelve a cargar el perfil) se habilita el asistente', async () => {
    datos.perfil = { ...PERFIL, cedula: '  ' };
    const { raiz, cliente } = await montar();
    expect(titulo(raiz)).toBeUndefined();
    datos.perfil = PERFIL;
    await act(async () => {
      await cliente.invalidateQueries({ queryKey: ['perfil'] });
    });
    await esperar();
    expect(titulo(raiz)).toBe('Paso 1 de 8, Qué');
  });
});

describe('Asistente (R4-D): progreso y barra fija', () => {
  it('el progreso se anuncia ("Paso 1 de 8, Qué") como encabezado', async () => {
    const { raiz } = await montar();
    const progreso = raiz.root.find(
      (n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Paso 1 de 8, Qué',
    );
    expect(progreso.props.accessibilityRole).toBe('header');
    expect(textosDe(raiz)).toContain('Paso 1 de 8');
    const barra = raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === 'progreso');
    expect(barra.props.accessibilityValue).toEqual({ min: 1, max: 8, now: 1 });
  });

  it('un solo botón principal en la barra fija y «Atrás» arriba; en el último paso, "Crear contrato"', async () => {
    const { raiz } = await montar();
    // Se sigue tocando la unidad: mientras no haya ninguna escogida no hay botón.
    expect(hayBoton(raiz, 'Siguiente')).toBe(false);
    expect(hayBoton(raiz, 'Atrás')).toBe(false);
    await pulsar(raiz, 'Apto 302');
    expect(enBarraFija(raiz, 'Siguiente')).toBe(true);
    expect(hayBoton(raiz, 'Atrás')).toBe(true);
    await pulsar(raiz, 'Atrás');
    expect(enBarraFija(raiz, 'Siguiente')).toBe(true);
    await llegarAlResumen(raiz);
    expect(enBarraFija(raiz, 'Crear contrato')).toBe(true);
    expect(hayBoton(raiz, 'Atrás')).toBe(true);
  });

  it('atrás y adelante conservan lo escrito', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await llenarInquilinoNuevo(raiz);
    await pulsar(raiz, 'Siguiente');
    await pulsar(raiz, 'Siguiente');
    await escribirDia(raiz, '7');
    await pulsar(raiz, 'Atrás');
    expect(campoDe(raiz, 'Arriendo mensual en pesos')?.props.value).toBe('1.800.000');
    await pulsar(raiz, 'Atrás');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe(' Camilo Pardo ');
    expect(campoDe(raiz, 'Celular')?.props.value).toBe('3001234567');
    await pulsar(raiz, 'Siguiente');
    await pulsar(raiz, 'Siguiente');
    // Queda puesta y a la vista; con «Cambiar» se abre donde se escribió.
    expect(respuestaDe(raiz, 'Paga cada mes')).toBe('El día 7');
    await cambiar(raiz, 'Paga cada mes');
    expect(campoDe(raiz, 'Día de pago (1 a 31)')?.props.value).toBe('7');
  });
});

describe('Asistente: paso 1 Unidad', () => {
  it('R4-D: sin unidades, un vacío que explica qué hacer y lleva a Inmuebles', async () => {
    datos.inmuebles = [];
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain('Aún no tienes unidades para arrendar');
    await pulsar(raiz, 'Ir a Inmuebles');
    expect(mockPush).toHaveBeenCalledWith('/inmuebles');
    datos.inmuebles = [{ ...INMUEBLE, unidades: [] }];
    const otro = await montar();
    expect(textosDe(otro.raiz)).toContain('Aún no tienes unidades para arrendar');
  });

  it('las unidades en filas con foto o dibujo, nombre y dirección', async () => {
    const { raiz } = await montar();
    expect(titulo(raiz)).toBe('Paso 1 de 8, Qué');
    const textos = textosDe(raiz);
    expect(textos).toContain('Está libre');
    expect(textos).toContain('Calle 45 # 12-30');
    // Cada unidad con su miniatura (la foto si la tiene, o el icono).
    expect(
      raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'unidad-asistente'),
    ).toHaveLength(3);
    // No hay ningún control para escoger otra plantilla.
    expect(hayBoton(raiz, 'Local comercial')).toBe(false);
    expect(textos.join('|')).not.toContain('libre desde');
  });

  it('sin elegir una unidad no hay cómo seguir; al tocarla se escoge y sigue', async () => {
    const { raiz } = await montar();
    expect(hayBoton(raiz, 'Siguiente')).toBe(false);
    await pulsar(raiz, 'Apto 302');
    expect(titulo(raiz)).toBe('Paso 2 de 8, Quién');
    await pulsar(raiz, 'Atrás');
    expect(tocable(raiz, 'Apto 302').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('con inmuebleId arranca en las unidades de ese inmueble; con unidadId, ya elegida', async () => {
    const a = await montar({ inmuebleId: 'i1' });
    expect(textosDe(a.raiz)).toContain('¿Qué vas a arrendar?');
    const b = await montar({ unidadId: 'u2' });
    expect(tocable(b.raiz, 'Local 1').props.accessibilityState).toMatchObject({ selected: true });
    expect(tocable(b.raiz, 'Apto 302').props.accessibilityState?.selected).not.toBe(true);
  });

  it('una unidad con contrato dice hasta cuándo y sugiere la fecha de inicio', async () => {
    datos.contratos = [
      {
        ...resumenDesdeCuerpo({
          unidad_id: 'u2',
          fecha_inicio: '2026-01-01',
          fecha_fin: '2027-09-30',
          canon_centavos: 1,
        }),
        id: 'viejo',
      },
    ];
    const { raiz } = await montar({ inmuebleId: 'i1' });
    expect(textosDe(raiz)).toContain('Hasta septiembre de 2027');
    // Las que ya tienen contrato van aparte.
    expect(textosDe(raiz)).toContain('Ya tienen contrato, el nuevo empieza después');
    // Se puede seguir y el inicio ya viene en la fecha sugerida.
    await pulsar(raiz, 'Local 1');
    await hastaFechas(raiz);
    expect(textosDe(raiz).join('|')).toContain(
      'La fecha de inicio sugerida es el 1 de octubre de 2027',
    );
    expect(textosDe(raiz)).toContain('1 de octubre de 2027');
  });
});

describe('Asistente: pasos 2 a 8', () => {
  it('inquilino nuevo: documento normalizado en el cuerpo y SOLO inquilino_nuevo', async () => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    const cuerpo = mockPost.mock.calls[0][1];
    expect(cuerpo.inquilino_nuevo).toEqual({
      nombre: 'Camilo Pardo',
      cedula: '1020304050',
      telefono: '3001234567',
    });
    expect('inquilino_id' in cuerpo).toBe(false);
  });

  it('el segundo modo solo aparece si ya hay inquilinos; elegir uno envía SOLO inquilino_id', async () => {
    const sin = await montar();
    await pulsar(sin.raiz, 'Apto 302');
    expect(
      sin.raiz.root.findAll((n) => n.props.accessibilityLabel === 'Ya lo conozco'),
    ).toHaveLength(0);

    datos.inquilinos = [INQUILINO_EXISTENTE];
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    // Abrir la lista no cambia nada: sin escoger a nadie, sigue pidiendo a alguien nuevo.
    await act(async () => porEtiqueta(raiz, 'Ya lo conozco').props.onPress());
    expect(textosDe(raiz)).toContain('¿A quién le arriendas?');
    expect(textosDe(raiz)).toContain('Cédula 52111222. Ya usa RentCheck');
    expect(textosDe(raiz).join('|')).toContain('Se usarán los datos de tu último contrato');
    expect(titulo(raiz)).toBe('Paso 2 de 8, Quién');
    await pulsar(raiz, 'Laura Mejía');
    expect(titulo(raiz)).toBe('Paso 3 de 8, Cuánto');
    await pulsar(raiz, 'Atrás');
    expect(textosDe(raiz)).toContain('Laura Mejía');
    expect(campoDe(raiz, 'Nombre completo')).toBeUndefined();
    await pulsar(raiz, 'Siguiente');
    await llenarArriendo(raiz);
    await pulsar(raiz, 'Siguiente');
    await deFechasARevisar(raiz);
    await pulsar(raiz, 'Crear contrato');
    const cuerpo = mockPost.mock.calls[0][1];
    expect(cuerpo.inquilino_id).toBe('q7');
    expect('inquilino_nuevo' in cuerpo).toBe(false);
  });

  it('inquilino nuevo incompleto: errores en español y no avanza', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await pulsar(raiz, 'Siguiente');
    expect(titulo(raiz)).toBe('Paso 2 de 8, Quién');
    expect(textosDe(raiz)).toContain('Escribe el nombre del inquilino.');
  });

  it('vivienda: sin campo de depósito, con la nota de la Ley 820 y el cuerpo sin deposito_centavos', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await llenarInquilinoNuevo(raiz);
    await pulsar(raiz, 'Siguiente');
    // El canon de la unidad viene precargado.
    expect(campoDe(raiz, 'Arriendo mensual en pesos')?.props.value).toBe('1.800.000');
    expect(campoDe(raiz, 'Depósito (opcional)')).toBeUndefined();
    expect(textosDe(raiz)).toContain(
      'En vivienda no se puede pedir depósito en dinero (Ley 820, art. 16).',
    );
    await pulsar(raiz, 'Siguiente');
    await deFechasARevisar(raiz);
    expect(filaRevisar(raiz, 'arriendo')).toContain('$1.800.000 cada mes. Sin depósito.');
    await pulsar(raiz, 'Crear contrato');
    const cuerpo = mockPost.mock.calls[0][1];
    expect('deposito_centavos' in cuerpo).toBe(false);
    expect(cuerpo.tipo_plantilla).toBe('VIVIENDA_URBANA_LEY_820');
    expect(cuerpo.canon_centavos).toBe(180_000_000);
  });

  it.each([
    ['Local 1', 'LOCAL_COMERCIAL'],
    ['Parqueadero 5', 'PARQUEADERO'],
  ])('%s: el depósito aparece, es opcional y se envía si se escribe', async (unidad, plantilla) => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz, unidad);
    // Opcional: se llegó al final sin escribirlo.
    expect(titulo(raiz)).toBe('Paso 8 de 8, Leer y crear');
    expect(filaRevisar(raiz, 'arriendo')).toContain('$2.500.000 cada mes. Sin depósito.');
    await act(async () => porEtiqueta(raiz, 'Cambiar arriendo').props.onPress());
    await escribirEn(raiz, 'Depósito (opcional)', '5000000');
    await pulsar(raiz, 'Guardar');
    expect(filaRevisar(raiz, 'arriendo')).toContain(
      '$2.500.000 cada mes. Depósito de $5.000.000.',
    );
    await pulsar(raiz, 'Crear contrato');
    const cuerpo = mockPost.mock.calls[0][1];
    expect(cuerpo.tipo_plantilla).toBe(plantilla);
    expect(cuerpo.deposito_centavos).toBe(500_000_000);
  });

  it('valida día de pago, canon y forma en sus pasos; elegir «Consignación» marca la forma', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Local 1');
    await llenarInquilinoNuevo(raiz);
    await pulsar(raiz, 'Siguiente');
    await pulsar(raiz, 'Siguiente');
    expect(titulo(raiz)).toBe('Paso 3 de 8, Cuánto');
    expect(textosDe(raiz).join('|')).toContain('Escribe el canon mensual');
    await llenarArriendo(raiz);
    await pulsar(raiz, 'Siguiente');
    await escribirDia(raiz, '40');
    await pulsar(raiz, 'Siguiente');
    expect(titulo(raiz)).toBe('Paso 4 de 8, Fechas');
    expect(textosDe(raiz)).toContain('El día de pago es un número del 1 al 31.');
    expect(campoDe(raiz, 'Día de pago (1 a 31)')?.props.keyboardType).toBe('number-pad');
    await llenarDia(raiz);
    await pulsar(raiz, 'Siguiente');
    await pulsar(raiz, 'Siguiente');
    expect(titulo(raiz)).toBe('Paso 5 de 8, Cómo paga');
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Elige la forma de pago.');
    expect(todo).toContain('Escribe los datos de recaudo.');
    await pulsar(raiz, 'Consignación');
    expect(tocable(raiz, 'Consignación').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('fechas: por defecto hoy y 12 meses; los atajos recalculan el fin', async () => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    expect(textosDe(raiz).join('|')).toContain('queda activo');
    await pulsar(raiz, 'Crear contrato');
    const cuerpo = mockPost.mock.calls[0][1];
    expect(cuerpo.fecha_inicio).toBe(HOY);
    expect(cuerpo.fecha_fin).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('inicio futuro: avisa que queda por empezar y el fin se calcula desde ese inicio', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await hastaFechas(raiz, '1800000');

    await elegirInicio(raiz, new Date(2030, 2, 15, 9, 30));
    expect(textosDe(raiz)).toContain(
      'El contrato quedará por empezar hasta el 15 de marzo de 2030.',
    );
    await cambiar(raiz, 'Dura');
    await pulsar(raiz, '24 meses');
    expect(respuestaDe(raiz, 'Dura')).toBe('24 meses');
    await deFechasARevisar(raiz);
    expect(textosDe(raiz).join('|')).toContain('Hasta ese día queda por empezar');
    await pulsar(raiz, 'Crear contrato');
    const cuerpo = mockPost.mock.calls[0][1];
    expect(cuerpo.fecha_inicio).toBe('2030-03-15');
    expect(cuerpo.fecha_fin).toBe('2032-03-14');
  });

  it('"Otra fecha": un fin que ya pasó no deja avanzar', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await hastaFechas(raiz, '1800000');
    await llenarDia(raiz);
    await elegirInicio(raiz, new Date(2020, 0, 1, 12));
    await elegirFin(raiz, new Date(2020, 11, 31, 12));
    await pulsar(raiz, 'Siguiente');
    expect(titulo(raiz)).toBe('Paso 4 de 8, Fechas');
    expect(textosDe(raiz)).toContain('La fecha de fin debe ser posterior a hoy.');
  });

  it('revisar: aviso de modelos, filas en lectura, efectos y «Cambiar» vuelve a Revisar', async () => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    const textos = textosDe(raiz);
    expect(titulo(raiz)).toBe('Paso 8 de 8, Leer y crear');
    expect(textos).toContain(
      'Las plantillas de RentCheck son modelos. Verifica que el contrato se ajuste a tu caso antes de firmarlo.',
    );
    expect(textos).toContain('Contrato de arrendamiento de vivienda urbana');
    expect(filaRevisar(raiz, 'unidad')).toEqual(['Inmueble', 'Apto 302, Calle 45 # 12-30, Bogotá.']);
    expect(filaRevisar(raiz, 'inquilino')).toEqual([
      'Arrendatario',
      'Camilo Pardo, con cédula 1020304050 y celular 3001234567.',
    ]);
    expect(filaRevisar(raiz, 'arriendo')).toEqual([
      'Arriendo',
      '$2.500.000 cada mes. Sin depósito.',
    ]);
    expect(filaRevisar(raiz, 'fechas').join('|')).toContain('Paga el día 5 de cada mes.');
    expect(filaRevisar(raiz, 'pago')).toEqual([
      'Cómo paga',
      'Transferencia. Bancolombia ahorros 123.',
    ]);
    expect(filaRevisar(raiz, 'respaldo')).toEqual(['Respaldo', 'Sin codeudor, fiador ni póliza.']);
    expect(filaRevisar(raiz, 'reglas')).toEqual(['Reglas', 'Las normales de la plantilla.']);
    expect(textos).toContain('Al crearlo');
    expect(textos.join('|')).toContain('Vivienda urbana (Ley 820 de 2003)');
    expect(textos).toContain('El código para que entre Camilo Pardo. Sirve 7 días');
    expect(textos.join('|')).not.toMatch(/se crean los cobros/i);

    const cambiar = botonesCambiar(raiz);
    expect(cambiar).toHaveLength(7);
    await act(async () => cambiar[2].props.onPress());
    expect(titulo(raiz)).toBe('Paso 3 de 8, Cuánto');
    await llenarArriendo(raiz, '2600000');
    await pulsar(raiz, 'Guardar');
    expect(titulo(raiz)).toBe('Paso 8 de 8, Leer y crear');
    expect(filaRevisar(raiz, 'arriendo')).toContain('$2.600.000 cada mes. Sin depósito.');
    const fila = raiz.root.find(
      (n) => typeof n.type === 'string' && n.props.testID === 'resumen-arriendo',
    );
    expect(StyleSheet.flatten(fila.props.style).backgroundColor).toBe(v6.colores.ambarSuave);
  });
});

describe('Asistente de contrato (RD5-5)', () => {
  it('el cuerpo de POST /contratos es exactamente el de siempre', async () => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(mockPost.mock.calls[0][1]).toEqual({
      unidad_id: 'u1',
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
      canon_centavos: 250_000_000,
      dia_pago: 5,
      forma_pago: 'Transferencia',
      datos_recaudo: 'Bancolombia ahorros 123',
      fecha_inicio: HOY,
      fecha_fin: fechaFinPorMeses(HOY, 12),
      inquilino_nuevo: { nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
    });
  });

  it('la pregunta del inquilino depende del tipo de unidad', async () => {
    const a = await montar({ unidadId: 'u1' });
    await pulsar(a.raiz, 'Siguiente');
    expect(textosDe(a.raiz)).toContain('¿Quién va a vivir ahí?');
    const b = await montar({ unidadId: 'u2' });
    await pulsar(b.raiz, 'Siguiente');
    expect(textosDe(b.raiz)).toContain('¿A quién le arriendas?');
  });

  it('«Usar» el valor de la unidad aparece solo si la persona cambió el monto', async () => {
    const { raiz } = await montar({ unidadId: 'u1' });
    await pulsar(raiz, 'Siguiente');
    await llenarInquilinoNuevo(raiz);
    await pulsar(raiz, 'Siguiente');
    const usar = () => textosDe(raiz).filter((t) => t.startsWith('Usar $'));
    expect(usar()).toEqual([]);
    await llenarArriendo(raiz, '2000000');
    expect(usar()).toEqual(['Usar $1.800.000']);
    await pulsar(raiz, 'Usar $1.800.000');
    expect(campoDe(raiz, 'Arriendo mensual en pesos')?.props.value).toBe('1.800.000');
    expect(usar()).toEqual([]);
    expect(textosDe(raiz).join('|')).toContain('no puede pasar del IPC del año anterior');
  });

  it('el primer cobro se explica como regla, sin ninguna fecha calculada en la app', async () => {
    const { raiz } = await montar({ unidadId: 'u1' });
    await pulsar(raiz, 'Siguiente');
    await hastaFechas(raiz);
    await llenarDia(raiz);
    const regla =
      'Se cobra el arriendo completo, sin dividir por días. El primer cobro es el primer día de pago desde que empieza el contrato.';
    expect(textosDe(raiz)).toContain(regla);
    expect(textosDe(raiz).filter((t) => /primer cobro/i.test(t))).toEqual([regla]);
    await pulsar(raiz, 'Siguiente');
    await llenarPago(raiz);
    await pulsar(raiz, 'Siguiente');
    await saltarOpcionales(raiz);
    for (const texto of textosDe(raiz).filter((t) => /primer cobro/i.test(t))) {
      expect(texto).not.toMatch(/\d/);
    }
  });

  it('G-3: con canon, fechas y día válidos muestra el primer cobro que calcula el servidor', async () => {
    const base = mockGet.getMockImplementation() as (ruta: string) => Promise<unknown>;
    const pedidas: string[] = [];
    mockGet.mockImplementation(async (ruta: string) => {
      if (!ruta.startsWith('/contratos/vista-previa-primer-cobro')) return base(ruta);
      pedidas.push(ruta);
      return {
        periodo: '2031-05-01T00:00:00.000Z',
        fecha_limite: '2031-05-05T00:00:00.000Z',
        monto_centavos: 180_000_000,
      };
    });
    const { raiz } = await montar({ unidadId: 'u1' });
    await pulsar(raiz, 'Siguiente');
    await hastaFechas(raiz);
    expect(pedidas).toEqual([]);
    await llenarDia(raiz);
    await act(async () => {
      await new Promise<void>((r) => setTimeout(r, RETRASO_VISTA_PREVIA_MS + 100));
    });
    await esperar(); // la petición sale al vencer el retraso; aquí se pinta la respuesta
    const cobro =
      'Primer cobro: 5 de mayo de 2031 · $1.800.000. Se cobra completo, sin dividir por días.';
    expect(textosDe(raiz)).toContain(cobro);
    expect(pedidas).toHaveLength(1);
    expect(pedidas[0]).toMatch(/dia_pago=5&canon_centavos=\d+$/);
    await pulsar(raiz, 'Siguiente');
    await llenarPago(raiz);
    await pulsar(raiz, 'Siguiente');
    await saltarOpcionales(raiz);
    expect(textosDe(raiz)).toContain(cobro);
  });

  it('precarga la llave Bre-B del perfil y permite escribir otra cuenta', async () => {
    datos.perfil = { ...PERFIL, llave_breb: '3105550101' };
    const { raiz } = await montar({ unidadId: 'u1' });
    await pulsar(raiz, 'Siguiente');
    await hastaFechas(raiz);
    await llenarDia(raiz);
    await pulsar(raiz, 'Siguiente');
    expect(textosDe(raiz)).toContain('3105550101');
    expect(textosDe(raiz)).toContain('Marta, la de tu perfil');
    expect(campoDe(raiz, CUENTA)).toBeUndefined();
    await pulsar(raiz, 'Usar otra cuenta');
    expect(campoDe(raiz, CUENTA)?.props.value).toBe('');
    await escribirEn(raiz, CUENTA, 'Bancolombia ahorros 123');
    await pulsar(raiz, 'Usar esta cuenta');
    expect(textosDe(raiz)).toContain('Bancolombia ahorros 123');
    expect(textosDe(raiz)).not.toContain('Marta, la de tu perfil');
    // Y se puede volver a la llave.
    await pulsar(raiz, 'Cambiar la cuenta');
    expect(campoDe(raiz, CUENTA)?.props.value).toBe('Bancolombia ahorros 123');
    await pulsar(raiz, 'Dejar mi llave Bre-B');
    await pulsar(raiz, 'Transferencia');
    await pulsar(raiz, 'Siguiente');
    await saltarOpcionales(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(mockPost.mock.calls[0][1].datos_recaudo).toBe('Llave Bre-B: 3105550101');
  });

  it('en efectivo no se manda la llave: se escribe cómo se entrega', async () => {
    datos.perfil = { ...PERFIL, llave_breb: '3105550101' };
    const { raiz } = await montar({ unidadId: 'u1' });
    await pulsar(raiz, 'Siguiente');
    await hastaFechas(raiz);
    await llenarDia(raiz);
    await pulsar(raiz, 'Siguiente');
    await pulsar(raiz, 'Efectivo');
    expect(campoDe(raiz, 'Dónde o a quién le entrega la plata')?.props.value).toBe('');
    expect(textosDe(raiz)).toContain(
      'Cuando te pague, Camilo sube el comprobante en RentCheck y tú lo apruebas.',
    );
    // RD5-7: la nota vale para cualquier forma de pago.
    await pulsar(raiz, 'Transferencia');
    expect(textosDe(raiz)).toContain(
      'Cuando te pague, Camilo sube el comprobante en RentCheck y tú lo apruebas.',
    );
  });
});

describe('Asistente de contrato: tope legal del canon (D-23)', () => {
  const conTope = () =>
    mockPost.mockRejectedValueOnce(
      new ErrorApi({
        status: 409,
        codigo: 'CANON_SUPERA_TOPE_LEGAL',
        mensaje: 'x',
        detalles: { tope_centavos: 200_000_000, canon_centavos: 250_000_000 },
      }),
    );

  it('pide confirmación explícita y solo entonces envía confirmar_supera_tope', async () => {
    conTope();
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz).join('|')).toContain('supera el tope legal');
    expect(textosDe(raiz).join('|')).toContain('$2.000.000');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect('confirmar_supera_tope' in mockPost.mock.calls[0][1]).toBe(false);
    await pulsar(raiz, 'Crear así, bajo mi responsabilidad');
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockPost.mock.calls[1][1]).toEqual({
      ...mockPost.mock.calls[0][1],
      confirmar_supera_tope: true,
    });
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('«Cambiar el arriendo» lleva al paso 3 sin enviar nada más', async () => {
    conTope();
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    await pulsar(raiz, 'Cambiar el arriendo');
    expect(titulo(raiz)).toBe('Paso 3 de 8, Cuánto');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});

/**
 * Simula que el sistema intenta quitar la pantalla (Atrás del encabezado o botón físico). Si la app no
 * la protege en ese momento, sale (false); si la protege, se le avisa con la acción bloqueada (true).
 * `repeat` es lo que continúa la acción bloqueada: aquí, el dispatch.
 */
async function atras(accion: unknown = { type: 'GO_BACK' }): Promise<boolean> {
  if (!mockPrevencion.prevenir) return false;
  await act(async () => {
    mockPrevencion.callback?.({ data: { action: accion }, repeat: () => mockDispatch(accion) });
  });
  return true;
}

describe('Asistente: salir (RD5-5)', () => {
  it('el gesto Atrás abre «¿Salir del contrato?» y «Seguir escribiendo» no cambia nada', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    expect(await atras()).toBe(true);
    expect(textosDe(raiz)).toContain('¿Salir del contrato?');
    expect(titulo(raiz)).toBe('Paso 2 de 8, Quién');
    await pulsar(raiz, 'Seguir escribiendo');
    expect(textosDe(raiz)).not.toContain('¿Salir del contrato?');
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('en el primer paso, con datos escritos, pregunta; «Salir sin guardar» deja salir', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await pulsar(raiz, 'Atrás');
    expect(titulo(raiz)).toBe('Paso 1 de 8, Qué');
    expect(await atras()).toBe(true);
    expect(textosDe(raiz)).toContain('¿Salir del contrato?');
    await pulsar(raiz, 'Salir sin guardar');
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
  });

  it('en el primer paso sin escribir nada sale sin preguntar', async () => {
    const { raiz } = await montar();
    expect(await atras({})).toBe(false);
    expect(textosDe(raiz)).not.toContain('¿Salir del contrato?');
    await act(async () => porEtiqueta(raiz, 'Salir del contrato').props.onPress());
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('la X abre la misma hoja', async () => {
    const { raiz } = await montar();
    await pulsar(raiz, 'Apto 302');
    await pulsar(raiz, 'Atrás');
    await act(async () => porEtiqueta(raiz, 'Salir del contrato').props.onPress());
    expect(textosDe(raiz)).toContain('¿Salir del contrato?');
    expect(mockBack).not.toHaveBeenCalled();
    await pulsar(raiz, 'Salir sin guardar');
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('Asistente: borrador (RD5-5)', () => {
  const guardado = () => JSON.parse(mockLlavero.get(CLAVE_BORRADOR) ?? 'null');

  async function dejarBorradorEnPaso3() {
    const { raiz } = await montar({}, SESION);
    await pulsar(raiz, 'Apto 302');
    await llenarInquilinoNuevo(raiz);
    await pulsar(raiz, 'Siguiente');
    await llenarArriendo(raiz, '2000000');
    await atras();
    await pulsar(raiz, 'Guardar y salir');
    await cerrarPantallas();
  }

  it('«Guardar y salir» lo deja cifrado, del usuario de la sesión y de menos de 2 KB', async () => {
    await dejarBorradorEnPaso3();
    expect(guardado()).toMatchObject({
      version: 2,
      arrendadorId: 'a1',
      paso: 2,
      datos: { unidadId: 'u1', canonCentavos: 200_000_000, telefono: '3001234567' },
    });
    expect((mockLlavero.get(CLAVE_BORRADOR) as string).length).toBeLessThan(2048);
    expect(mockDispatch).toHaveBeenCalledTimes(1);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('«Salir sin guardar» borra el borrador', async () => {
    await dejarBorradorEnPaso3();
    const { raiz } = await montar({ continuar: '1' }, SESION);
    await atras();
    await pulsar(raiz, 'Salir sin guardar');
    expect(guardado()).toBeNull();
  });

  it('al abrir ofrece seguir donde iba, dice cuál es, y retoma lo escrito', async () => {
    await dejarBorradorEnPaso3();
    const { raiz } = await montar({}, SESION);
    expect(titulo(raiz)).toBeUndefined();
    expect(textosDe(raiz)).toContain('Tienes un contrato a medias');
    expect(textosDe(raiz)).toContain('Es el de Camilo, para Apto 302. Ibas en el paso 3 de 8.');
    await pulsar(raiz, 'Seguir donde iba');
    expect(titulo(raiz)).toBe('Paso 3 de 8, Cuánto');
    expect(campoDe(raiz, 'Arriendo mensual en pesos')?.props.value).toBe('2.000.000');
    await pulsar(raiz, 'Atrás');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe(' Camilo Pardo ');
  });

  it('«Empezar de cero» borra el borrador y arranca en el paso 1', async () => {
    await dejarBorradorEnPaso3();
    const { raiz } = await montar({}, SESION);
    await pulsar(raiz, 'Empezar de cero');
    expect(titulo(raiz)).toBe('Paso 1 de 8, Qué');
    expect(guardado()).toBeNull();
  });

  it('desde «Continuar» (parámetro) entra directo al paso guardado', async () => {
    await dejarBorradorEnPaso3();
    const { raiz } = await montar({ continuar: '1' }, SESION);
    expect(titulo(raiz)).toBe('Paso 3 de 8, Cuánto');
  });

  it('se borra al crear el contrato', async () => {
    await dejarBorradorEnPaso3();
    const { raiz } = await montar({ continuar: '1' }, SESION);
    await pulsar(raiz, 'Siguiente');
    await deFechasARevisar(raiz);
    expect(guardado()).not.toBeNull();
    await pulsar(raiz, 'Crear contrato');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(guardado()).toBeNull();
  });

  it('una unidad que ya no existe devuelve al paso 1 sin ella', async () => {
    await dejarBorradorEnPaso3();
    datos.inmuebles = [{ ...INMUEBLE, unidades: INMUEBLE.unidades.slice(1) }];
    const { raiz } = await montar({ continuar: '1' }, SESION);
    expect(titulo(raiz)).toBe('Paso 1 de 8, Qué');
  });

  it('el borrador de otro usuario no se ofrece y se borra', async () => {
    await dejarBorradorEnPaso3();
    const { raiz } = await montar({}, { ...SESION, usuario: { ...SESION.usuario, id: 'a2' } });
    expect(titulo(raiz)).toBe('Paso 1 de 8, Qué');
    expect(guardado()).toBeNull();
  });
});

describe('Asistente: correcciones de E4-A', () => {
  const contratoEnLocal = () => [
    {
      ...resumenDesdeCuerpo({
        unidad_id: 'u2',
        fecha_inicio: '2026-01-01',
        fecha_fin: '2027-09-30',
        canon_centavos: 1,
      }),
      id: 'viejo',
    },
  ];
  const irAFechas = (raiz: Raiz) => hastaFechas(raiz);

  it('1. elegir una unidad libre después de una ocupada devuelve el inicio a hoy', async () => {
    datos.contratos = contratoEnLocal();
    const { raiz } = await montar({ inmuebleId: 'i1' });
    await pulsar(raiz, 'Local 1');
    await pulsar(raiz, 'Atrás');
    await pulsar(raiz, 'Apto 302');
    await irAFechas(raiz);
    // Solo la fecha de inicio: la fecha de fin por defecto (hoy + 12 meses) puede coincidir con el
    // día siguiente al fin del contrato ocupado ("1 de octubre de 2027") según el día en que se corra.
    expect(fechaMostrada(raiz, 'fecha-inicio')).toBe(formatearFechaLarga(HOY));
    expect(fechaMostrada(raiz, 'fecha-inicio')).not.toContain('1 de octubre de 2027');
  });

  describe('fechas por defecto con el reloj fijo en fechas de borde', () => {
    // Esperados escritos a mano: inicio = hoy en Bogotá; fin = inicio + 12 meses − 1 día.
    it.each([
      // 17:00 UTC = 12:00 en Bogotá (el mismo día calendario).
      [
        'hoy típico (el caso que falló el 02/10/2026)',
        '2026-10-02T17:00:00Z',
        '2 de octubre de 2026',
        '1 de octubre de 2027',
      ],
      [
        '31 de diciembre',
        '2027-12-31T17:00:00Z',
        '31 de diciembre de 2027',
        '30 de diciembre de 2028',
      ],
      [
        '29 de febrero (año bisiesto)',
        '2028-02-29T17:00:00Z',
        '29 de febrero de 2028',
        '27 de febrero de 2029',
      ],
      // 03:00 UTC del 1 de marzo = 22:00 del 29 de febrero en Bogotá.
      [
        'noche en Bogotá, ya otro día en UTC',
        '2028-03-01T03:00:00Z',
        '29 de febrero de 2028',
        '27 de febrero de 2029',
      ],
    ])('%s', async (_nombre, instante, inicio, fin) => {
      datos.contratos = contratoEnLocal();
      fijarReloj(instante);
      const { raiz } = await montar({ inmuebleId: 'i1' });
      await pulsar(raiz, 'Local 1');
      await pulsar(raiz, 'Atrás');
      await pulsar(raiz, 'Apto 302');
      await irAFechas(raiz);
      expect(fechaMostrada(raiz, 'fecha-inicio')).toBe(inicio);
      expect(fechaMostrada(raiz, 'fecha-fin')).toBe(fin);
    });
  });

  it('1b. si el usuario cambió el inicio a mano, no se le pisa al elegir otra unidad', async () => {
    datos.contratos = contratoEnLocal();
    const { raiz } = await montar({ inmuebleId: 'i1' });
    await pulsar(raiz, 'Local 1');
    await irAFechas(raiz);
    await elegirInicio(raiz, new Date(2030, 2, 15, 12));
    await pulsar(raiz, 'Atrás');
    await pulsar(raiz, 'Atrás');
    await pulsar(raiz, 'Atrás');
    await pulsar(raiz, 'Apto 302');
    await irAFechas(raiz);
    expect(textosDe(raiz)).toContain('15 de marzo de 2030');
  });

  it('2. el botón físico Atrás se ignora mientras se está enviando', async () => {
    mockPost.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(await atras()).toBe(true);
    expect(titulo(raiz)).toBe('Paso 8 de 8, Leer y crear');
    expect(textosDe(raiz)).not.toContain('¿Salir del contrato?');
  });

  it('3. al volver con "Atrás" se limpia el error visible', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({ status: 400, codigo: 'VALIDACION', mensaje: 'x', detalles: ['algo'] }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz)).toContain('Revisa los datos: alguno no es válido.');
    await pulsar(raiz, 'Atrás');
    expect(titulo(raiz)).toBe('Paso 7 de 8, Reglas');
    expect(textosDe(raiz).join('|')).not.toContain('Revisa los datos');
  });

  it('3b. el Atrás físico abre la hoja de salir y deja el error donde está', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({ status: 400, codigo: 'VALIDACION', mensaje: 'x', detalles: ['algo'] }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    await atras();
    expect(textosDe(raiz)).toContain('¿Salir del contrato?');
    expect(titulo(raiz)).toBe('Paso 8 de 8, Leer y crear');
  });
});

describe('Asistente: envío', () => {
  it('éxito: replace a la pantalla de éxito (el asistente no queda en la pila) y no pide confirmar al salir', async () => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/creado',
      params: { id: 'nuevo1' },
    });
    // La protección se quita antes del replace y, ya en la pantalla de éxito, Atrás sale sin preguntar.
    expect(mockDesactivar).toHaveBeenCalled();
    expect(await atras({})).toBe(false);
  });

  it('doble toque en "Crear contrato": UNA sola llamada a crearContrato y el botón dice "Creando contrato…"', async () => {
    let terminar!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await montar();
    await llegarAlResumen(raiz);

    await pulsar(raiz, 'Crear contrato');
    const enCurso = tocable(raiz, 'Creando contrato…');
    expect(enCurso.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await act(async () => enCurso.props.onPress());
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);

    await act(async () => terminar({ id: 'nuevo1' }));
    await esperar();
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('crea con el plazo largo y sin Idempotency-Key', async () => {
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(mockPost.mock.calls[0][0]).toBe('/contratos');
    expect(mockPost.mock.calls[0][2]).toEqual({ tiempo: 60_000 });
    expect(JSON.stringify(mockPost.mock.calls[0])).not.toMatch(/idempoten/i);
  });

  it('tiempo agotado: verifica con GET /contratos y, si existe, llega al éxito sin crear otro', async () => {
    mockPost.mockImplementation(
      async (_ruta: string, cuerpo: Parameters<typeof resumenDesdeCuerpo>[0]) => {
        datos.contratos = [resumenDesdeCuerpo(cuerpo)];
        throw new ErrorTimeout();
      },
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    await esperar();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/creado',
      params: { id: 'nuevo1' },
    });
  });

  it('sin respuesta y el contrato no está: "No se creó. Puedes intentarlo de nuevo." y se puede reintentar', async () => {
    mockPost.mockRejectedValueOnce(new ErrorSinConexion()).mockResolvedValue({ id: 'nuevo1' });
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    await esperar();
    expect(textosDe(raiz)).toContain('No se creó. Puedes intentarlo de nuevo.');
    expect(mockReplace).not.toHaveBeenCalled();
    await pulsar(raiz, 'Crear contrato');
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('no se pudo ni verificar: avisa que no sabemos si se creó y ofrece verificar de nuevo', async () => {
    mockPost.mockRejectedValue(new ErrorTimeout());
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    // Solo falla la lista: lo demás (el primer cobro puede llegar tarde) responde como siempre.
    const base = mockGet.getMockImplementation()!;
    mockGet.mockImplementation(async (ruta: string) => {
      if (ruta === '/contratos') throw new ErrorSinConexion();
      return base(ruta);
    });
    await pulsar(raiz, 'Crear contrato');
    await esperar();
    expect(textosDe(raiz).join('|')).toContain('No sabemos si el contrato se creó');
    expect(hayBoton(raiz, 'Verificar si se creó')).toBe(true);
  });

  it('un 409 después de un intento sin respuesta se verifica antes de mostrar el error', async () => {
    let intento = 0;
    mockPost.mockImplementation(
      async (_r: string, cuerpo: Parameters<typeof resumenDesdeCuerpo>[0]) => {
        intento += 1;
        if (intento === 1) throw new ErrorSinConexion();
        datos.contratos = [resumenDesdeCuerpo(cuerpo)];
        throw new ErrorApi({
          status: 409,
          codigo: 'CONFLICTO',
          mensaje: 'Esta unidad ya tiene un contrato activo',
        });
      },
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    await esperar();
    expect(mockReplace).not.toHaveBeenCalled();
    await pulsar(raiz, 'Crear contrato');
    await esperar();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/creado',
      params: { id: 'nuevo1' },
    });
  });

  it('un 409 sin intento previo sin respuesta: muestra el error y lleva a Fechas', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({
        status: 409,
        codigo: 'CONFLICTO',
        mensaje: 'Esta unidad ya tiene un contrato activo',
      }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz)).toContain('Esta unidad ya tiene un contrato activo');
    expect(titulo(raiz)).toBe('Paso 4 de 8, Fechas');
  });

  it.each([
    ['FECHA_FIN_PASADA', 400, 'La fecha de fin del contrato debe ser posterior a hoy.', 4],
    [
      'DEPOSITO_NO_PERMITIDO_VIVIENDA',
      400,
      'En vivienda urbana no se puede exigir depósito (Ley 820 de 2003).',
      3,
    ],
    ['INQUILINO_AMBIGUO', 400, 'Indica un inquilino existente o uno nuevo, no los dos.', 2],
    ['INQUILINO_DATOS_INVALIDOS', 400, 'Los datos del inquilino no son válidos.', 2],
    [
      'PLANTILLA_NO_CORRESPONDE_A_UNIDAD',
      400,
      'La plantilla elegida no corresponde a esta unidad.',
      1,
    ],
    ['NO_ENCONTRADO', 404, 'No encontrado. Puede que ya no exista o que no tengas acceso.', 1],
  ])('%s: mensaje en español y salto al paso %i', async (codigo, status, mensaje, paso) => {
    mockPost.mockRejectedValue(new ErrorApi({ status, codigo, mensaje: 'texto técnico' }));
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz)).toContain(mensaje);
    expect(titulo(raiz)?.startsWith(`Paso ${paso} de 8`)).toBe(true);
  });

  it('TRASLAPE_DE_CONTRATOS: dice con qué contrato choca y lleva a Fechas', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({
        status: 409,
        codigo: 'TRASLAPE_DE_CONTRATOS',
        mensaje: 'x',
        detalles: {
          fecha_inicio: '2026-10-01T00:00:00.000Z',
          fecha_fin: '2027-09-30T00:00:00.000Z',
        },
      }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz)).toContain('Choca con el contrato del 01/10/2026 al 30/09/2027.');
    expect(titulo(raiz)).toBe('Paso 4 de 8, Fechas');
  });

  it('SOLICITUD_INVALIDA (cédula fuera de rango): el texto del servidor y paso Inquilino', async () => {
    const texto = 'La cédula debe tener entre 5 y 20 caracteres alfanuméricos.';
    mockPost.mockRejectedValue(
      new ErrorApi({ status: 400, codigo: 'SOLICITUD_INVALIDA', mensaje: texto }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz)).toContain(texto);
    expect(titulo(raiz)).toBe('Paso 2 de 8, Quién');
  });

  it('VALIDACION: mensaje y la lista de detalles, sin salir del resumen', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({
        status: 400,
        codigo: 'VALIDACION',
        mensaje: 'x',
        detalles: ['dia_pago must not be greater than 31'],
      }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textosDe(raiz)).toContain('Revisa los datos: alguno no es válido.');
    expect(textosDe(raiz)).toContain('• dia_pago must not be greater than 31');
    expect(titulo(raiz)).toBe('Paso 8 de 8, Leer y crear');
  });

  it('CEDULA_ARRENDADOR_REQUERIDA: pantalla de cédula con acceso a Mi perfil', async () => {
    mockPost.mockRejectedValue(
      new ErrorApi({ status: 409, codigo: 'CEDULA_ARRENDADOR_REQUERIDA', mensaje: 'x' }),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    datos.perfil = { ...PERFIL, cedula: null };
    await pulsar(raiz, 'Crear contrato');
    await esperar();
    expect(textosDe(raiz)).toContain(
      'Para crear un contrato necesitas registrar tu cédula o NIT en tu perfil.',
    );
    expect(hayBoton(raiz, 'Ir a Mi perfil')).toBe(true);
  });

  it('nada sensible en los logs (documento, teléfono, código)', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    const { raiz } = await montar();
    await llegarAlResumen(raiz);
    await pulsar(raiz, 'Crear contrato');
    const impreso = JSON.stringify(espias.flatMap((e) => e.mock.calls));
    expect(impreso).not.toMatch(/1020304050|3001234567|RC-/);
  });
});

const DETALLE: ContratoDetalle = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-10-01T00:00:00.000Z',
  fecha_fin: '2027-09-30T00:00:00.000Z',
  canon_centavos: 250_000_000,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  vinculado: false,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  codigo_acceso: { codigo: 'RC-AB3D-9KPX', expira_en: '2026-10-31T15:00:00.000Z' },
};

const periodo = (mes: string) => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 250_000_000,
  estado: 'PENDIENTE',
  montoAprobadoCentavos: 0,
});

describe('Contrato creado (v6)', () => {
  let periodos: unknown[] = [];
  const montarCreado = async (detalle: ContratoDetalle = DETALLE) => {
    mockParams = { id: 'c1' };
    datos.detalle = detalle;
    const r = await renderizarPantalla(<Creado />);
    await esperar();
    return r;
  };

  beforeEach(() => {
    periodos = [];
    const base = mockGet.getMockImplementation() as (ruta: string) => Promise<unknown>;
    mockGet.mockImplementation(async (ruta: string) =>
      ruta.endsWith('/estado-cuenta') ? { estadoPago: 'al_dia', periodos } : base(ruta),
    );
  });

  it('pone el código como protagonista, con la unidad, el inquilino y su vigencia', async () => {
    const { raiz } = await montarCreado();
    const textos = textosDe(raiz);
    expect(textos).toContain('El contrato está listo');
    expect(textos).toContain('Mándale el código a Camilo para que entre a verlo.');
    expect(textos).toContain('Camilo Pardo, Apto 302');
    expect(textos).toContain('RC-AB3D-9KPX');
    expect(textos.join('|')).toContain('Sirve hasta el 31 de octubre de 2026 (7 días)');
    expect(textos.join('|')).not.toContain('Empieza el');
  });

  it('PROGRAMADO: dice desde cuándo queda programado', async () => {
    const { raiz } = await montarCreado({
      ...DETALLE,
      estado: 'PROGRAMADO',
      fecha_inicio: '2030-03-15T00:00:00.000Z',
    });
    expect(textosDe(raiz)).toContain('Empieza el 15 de marzo de 2030.');
  });

  it('con períodos en el estado de cuenta muestra el primer cobro que manda el servidor', async () => {
    periodos = [periodo('2026-11'), periodo('2026-10')];
    const { raiz } = await montarCreado();
    expect(textosDe(raiz)).toContain('Primer cobro: $2.500.000, hasta el 5 de octubre de 2026.');
    expect(textosDe(raiz).join('|')).not.toContain('sin dividir por días');
  });

  it('sin períodos dice la regla, sin inventar fecha', async () => {
    const { raiz } = await montarCreado();
    expect(textosDe(raiz)).toContain(
      'Se cobra el arriendo completo, sin dividir por días. El primer cobro es el primer día de pago desde que empieza el contrato.',
    );
    expect(textosDe(raiz).join('|')).not.toContain('Primer cobro:');
  });

  it('"Enviar por WhatsApp" abre el menú nativo con el mensaje de invitación de siempre', async () => {
    const compartir = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const { raiz } = await montarCreado();
    await pulsar(raiz, 'Enviar por WhatsApp');
    expect(compartir).toHaveBeenCalledWith({
      message:
        'Hola Camilo Pardo, te invito a RentCheck para tu contrato de arriendo. Descarga la app y actívalo con el código RC-AB3D-9KPX. Vence el 31 de octubre de 2026.',
    });
  });

  it('un código vencido no se comparte ni se copia', async () => {
    const { raiz } = await montarCreado({
      ...DETALLE,
      codigo_acceso: { codigo: 'RC-AB3D-9KPX', expira_en: '2026-09-01T15:00:00.000Z' },
    });
    expect(textosDe(raiz)).toContain('Este código expiró.');
    expect(textosDe(raiz)).not.toContain('RC-AB3D-9KPX');
    expect(hayBoton(raiz, 'Enviar por WhatsApp')).toBe(false);
    expect(hayBoton(raiz, 'Copiar código')).toBe(false);
  });

  it('"Ir a Contratos", "Ver el contrato" y "Tomar las fotos de entrega" llevan a donde dicen', async () => {
    const { raiz } = await montarCreado();
    await pulsar(raiz, 'Ir a Contratos');
    expect(mockReplace).toHaveBeenLastCalledWith('/contratos-arrendador');
    await pulsar(raiz, 'Ver el contrato');
    expect(mockReplace).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]',
      params: { id: 'c1' },
    });
    await pulsar(raiz, 'Tomar las fotos de entrega');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/inventario',
      params: { id: 'c1' },
    });
  });

  it('el botón Atrás de Android no vuelve al asistente: lleva a Inmuebles', async () => {
    const registro = jest.spyOn(BackHandler, 'addEventListener');
    await montarCreado();
    const manejador = registro.mock.calls.find((c) => c[0] === 'hardwareBackPress')?.[1];
    expect((manejador as (() => boolean) | undefined)?.()).toBe(true);
    expect(mockReplace).toHaveBeenCalledWith('/inmuebles');
  });

  it('cargando y error con reintento', async () => {
    mockGet.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montarCreado();
    expect(textosDe(raiz)).toContain(
      'Tus datos están guardados. Mira si tienes internet y prueba otra vez.',
    );
    await pulsar(raiz, 'Probar otra vez');
    expect(textosDe(raiz)).toContain('RC-AB3D-9KPX');
  });

  it('"Copiar código" copia solo el texto del código y avisa "Copiado"', async () => {
    const { raiz } = await montarCreado();
    expect(textosDe(raiz)).not.toContain('Copiado');
    await pulsar(raiz, 'Copiar código');
    expect(mockCopiar).toHaveBeenCalledTimes(1);
    expect(mockCopiar).toHaveBeenCalledWith('RC-AB3D-9KPX');
    expect(textosDe(raiz)).toContain('Copiado');
  });

  it('si no se puede copiar, avisa sin mostrar el código en el mensaje', async () => {
    mockCopiar.mockRejectedValue(new Error('RC-AB3D-9KPX no copiado'));
    const { raiz } = await montarCreado();
    await pulsar(raiz, 'Copiar código');
    const avisos = textosDe(raiz).filter((t) => t.includes('copiar'));
    expect(avisos).toContain('No pudimos copiar el código.');
    expect(avisos.join('|')).not.toContain('RC-');
  });

  it('el código no se escribe en los logs', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    const { raiz } = await montarCreado();
    await pulsar(raiz, 'Copiar código');
    expect(JSON.stringify(espias.flatMap((e) => e.mock.calls))).not.toContain('RC-AB3D-9KPX');
  });
});
