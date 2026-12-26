// De la frase a la pantalla donde la persona confirma, con la API simulada y una navegación mínima: solo se
// monta la pantalla de arriba, así que todo lo que sobrevive entre pantallas viene de la memoria (IA2-A).
import { Fragment, useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus, Linking, Text } from 'react-native';
import { act } from 'react-test-renderer';

import AsistenteArrendador from '../../app/(arrendador)/asistente-arrendador';
import Cobrar from '../../app/(arrendador)/cobrar';
import Nuevo from '../../app/(arrendador)/contrato/nuevo';
import AsistenteInquilino from '../../app/(inquilino)/asistente';
import NuevaSolicitud from '../../app/(inquilino)/nueva-solicitud';
import type { PanelArrendador } from '../api/panel';
import { duenoDe, leerAsistente, leerEntrega } from '../asistente/memoria';
import { reiniciarRegistroEnMemoria } from '../cobro/registro';
import { TEXTO_EMERGENCIA } from '../componentes/v6/AvisoEmergencia';
import { CLAVE_BORRADOR } from '../contratos/borrador';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { TEXTO_YA_ABIERTO_HOY } from '../componentes/v6/Recordatorio';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { panelEjemplo } from '../pruebas/datosPanel';
import { campoDe, escribirEn, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

type Ruta = { pathname: string; params: Record<string, string> };
const mockNav = {
  pila: [] as Ruta[],
  oyentes: new Set<() => void>(),
  cambiar(pila: Ruta[]) {
    mockNav.pila = pila;
    mockNav.oyentes.forEach((o) => o());
  },
  leer(href: string | Ruta): Ruta {
    if (typeof href !== 'string') return href;
    const [pathname, consulta = ''] = href.split('?');
    return { pathname, params: Object.fromEntries(new URLSearchParams(consulta)) };
  },
};
const mockRouter = {
  push: (h: string | Ruta) => mockNav.cambiar([...mockNav.pila, mockNav.leer(h)]),
  replace: (h: string | Ruta) => mockNav.cambiar([...mockNav.pila.slice(0, -1), mockNav.leer(h)]),
  back: () => mockNav.cambiar(mockNav.pila.slice(0, -1)),
  canGoBack: () => mockNav.pila.length > 1,
};
const mockGet = jest.fn();
const mockPost = jest.fn();
const mockSubir = jest.fn();
const mockLlavero = new Map<string, string>();
let mockGuardarFalla = false;

jest.mock('expo-router', () => {
  const { useEffect: mockEfecto } = jest.requireActual('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockNav.pila[mockNav.pila.length - 1].params,
    usePreventRemove: () => () => undefined,
    useFocusEffect: (efecto: () => void) => mockEfecto(efecto, [efecto]),
    Stack: { Screen: () => null },
  };
});
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (c: string) => mockLlavero.get(c) ?? null,
  setItemAsync: async (c: string, v: string) => {
    if (mockGuardarFalla) throw new Error('sin llavero');
    mockLlavero.set(c, v);
  },
  deleteItemAsync: async (c: string) => void mockLlavero.delete(c),
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));

const PANTALLAS: Record<string, () => React.ReactNode> = {
  '/asistente-arrendador': () => <AsistenteArrendador />,
  '/contrato/nuevo': () => <Nuevo />,
  '/cobrar': () => <Cobrar />,
  '/asistente': () => <AsistenteInquilino />,
  '/nueva-solicitud': () => (
    <ContratoSeleccionadoProvider>
      <NuevaSolicitud />
    </ContratoSeleccionadoProvider>
  ),
};

function Navegacion() {
  const pila = useSyncExternalStore(
    (o) => {
      mockNav.oyentes.add(o);
      return () => mockNav.oyentes.delete(o);
    },
    () => mockNav.pila,
  );
  const { pathname } = pila[pila.length - 1];
  // Una clave por profundidad: cada pantalla que se abre es otra.
  return <Fragment key={`${pila.length}${pathname}`}>{PANTALLAS[pathname]?.() ?? <Text>{pathname}</Text>}</Fragment>;
}

const ARRENDADOR: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const INQUILINO: DatosSesion = {
  token: crearToken({ inquilinoId: 'q1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'q1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};
const UNIDADES = [
  unidadEjemplo({ id: 'u1', nombre: 'Apto 101', canon_base_centavos: 180_000_000 }),
  unidadEjemplo({ id: 'u2', nombre: 'Apto 102', canon_base_centavos: 150_000_000 }),
];
const OPCIONES = UNIDADES.map((u) => ({
  inmueble_id: 'i1', unidad_id: u.id, unidad: u.nombre, direccion: 'Calle 1', libre: u.id === 'u1',
}));
const DATOS = {
  inmueble_id: 'i1', unidad_id: 'u1', unidad: 'Apto 101', direccion: 'Calle 1', plantilla: 'VIVIENDA_URBANA_LEY_820',
  inquilino_nombre: 'Nombre Apellido', canon_centavos: 120_000_000, dia_pago: 5, forma_pago: 'transferencia',
  fecha_inicio: '2026-11-01', fecha_fin: '2027-10-31', duracion_meses: 12,
};
const contrato = (datos: object = {}, extra: object = {}) => ({
  tipo: 'CONTRATO',
  datos: { ...DATOS, ...datos },
  primer_cobro: { periodo: '2026-11', fecha_limite: '2026-11-05', monto_centavos: 120_000_000 },
  faltantes: ['INQUILINO_CEDULA', 'INQUILINO_TELEFONO'],
  opciones_unidad: [],
  avisos: [],
  ...extra,
});
const SIN_UNIDAD = contrato(
  { inmueble_id: null, unidad_id: null, unidad: null, direccion: null },
  { opciones_unidad: OPCIONES, faltantes: ['UNIDAD', 'INQUILINO_CEDULA'] },
);

let borradorDelServidor: unknown;
let contratos: unknown[];
let panel: PanelArrendador;
let textoDelServidor: string;
/** undefined: un servidor que todavía no manda el campo. */
let emergenciaDelServidor: boolean | undefined;

type Montada = Awaited<ReturnType<typeof renderizarPantalla>>;
type Raiz = Montada['raiz'];
const esperar = () => act(async () => void (await new Promise<void>((r) => setTimeout(r, 15))));
const tocar = async (raiz: Raiz, nombre: string) => {
  const nodo = raiz.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      ['button', 'radio', 'link'].includes(n.props.accessibilityRole) &&
      (n.props.accessibilityLabel === nombre || n.findAll((h) => h.props.children === nombre).length > 0),
  )[0];
  if (!nodo) throw new Error(`No hay «${nombre}» en: ${textosDe(raiz).join(' | ')}`);
  await act(async () => nodo.props.onPress());
  await esperar();
};
const preguntar = async (raiz: Raiz, texto = 'una frase') => {
  await escribirEn(raiz, 'Escribe tu pregunta', texto);
  await tocar(raiz, 'Enviar pregunta');
};
const abrir = async (ruta: string, sesion = ARRENDADOR) => {
  mockNav.pila = [mockNav.leer(ruta)];
  const montada = await renderizarPantalla(<Navegacion />, sesion);
  await esperar();
  return montada;
};
const paso = (raiz: Raiz) => textosDe(raiz).find((t) => /^Paso \d/.test(t));
const enviosAlServidor = () => mockPost.mock.calls.filter(([ruta]) => ruta !== '/asistente/mensaje');
const guardado = () => JSON.parse(mockLlavero.get(CLAVE_BORRADOR) ?? 'null');

beforeEach(() => {
  fijarReloj();
  mockLlavero.clear();
  mockGuardarFalla = false;
  contratos = [];
  emergenciaDelServidor = undefined;
  textoDelServidor = 'Preparé el borrador.\nArriendo de Apto 101.';
  panel = panelCon(moroso('c1', '3001234567'), moroso('c2', '3109998888'), moroso('c3', null));
  reiniciarRegistroEnMemoria();
  mockSubir.mockReset().mockResolvedValue({ id: 's1' });
  jest.restoreAllMocks();
  abrirUrl = jest.spyOn(Linking, 'openURL');
  abrirUrl.mockReset().mockResolvedValue(true);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_evento, oyente) => {
    const alCambiar = oyente as (e: AppStateStatus) => void;
    alVolver.add(alCambiar);
    return { remove: () => void alVolver.delete(alCambiar) };
  });
  borradorDelServidor = contrato();
  mockGet.mockReset().mockImplementation(async (ruta: string) => {
    if (ruta === '/arrendadores/perfil') return PERFIL;
    if (ruta === '/inmuebles') return [inmuebleEjemplo({ id: 'i1', direccion: 'Calle 1', unidades: UNIDADES })];
    if (ruta === '/contratos') return contratos;
    if (ruta === '/inquilinos') return [];
    if (ruta === '/arrendadores/panel') return panel;
    if (ruta === '/inquilino/contratos') return CONTRATOS_INQUILINO;
    if (ruta === '/auth/capacidades') return { ia: { activa: true } };
    throw new Error(`GET ${ruta}`);
  });
  mockPost.mockReset().mockImplementation(async (ruta: string) => {
    if (ruta === '/asistente/mensaje') {
      return {
        respuesta: textoDelServidor,
        acciones: [], herramientas_usadas: [], tarjetas: [], fuentes_legales: [],
        calculado_en: '2026-10-02T17:00:00Z', borrador: borradorDelServidor,
        ...(emergenciaDelServidor === undefined ? {} : { emergencia: emergenciaDelServidor }),
      };
    }
    if (ruta === '/contratos') return { id: 'nuevo1' };
    throw new Error(`POST ${ruta}`);
  });
});
afterEach(restaurarReloj);

const PERFIL = {
  id: 'a1', nombre: 'Marta', correo: 'm@x.co', telefono: '3', cedula: '1020304050', foto_cedula_nit_url: null,
  creado_en: 'x', llave_breb: '3105550101',
};

let abrirUrl: jest.SpyInstance;
const alVolver = new Set<(e: AppStateStatus) => void>();
const volverALaApp = async () => {
  await act(async () => {
    alVolver.forEach((o) => o('active'));
  });
  await esperar();
};

type Moroso = PanelArrendador['morosos'][number];
function moroso(id: string, telefono: string | null, extra: Partial<Moroso> = {}): Moroso {
  return {
    contrato_id: id, telefono, unidad: { id: `u-${id}`, nombre: `Unidad ${id}` },
    inmueble: { id: 'i1', direccion: 'Calle 1' }, inquilino: { nombre: `Persona ${id}` }, periodos: 1,
    monto_centavos: 100_000_000, dias_mora: 27, periodos_detalle: [], periodo_mas_antiguo: '2026-09-01', ...extra,
  };
}
function panelCon(...morosos: Moroso[]): PanelArrendador {
  return panelEjemplo({
    mes: '2026-10', calculado_para: '2026-10-02', morosos,
    mora: { contratos: morosos.length, periodos: morosos.length, total_centavos: 300_000_000 },
  });
}
const cobros = (...ids: string[]) => ({
  tipo: 'COBROS',
  contratos: ids.map((id) => ({
    contrato_id: id, inquilino: `Persona ${id}`, unidad: `Unidad ${id}`, saldo_centavos: 100_000_000, periodos: 1,
    dias_mora: 27, periodo_mas_antiguo: '2026-09-01',
  })),
  total_centavos: 300_000_000,
  omitidos: 2,
});
const deshabilitado = (raiz: Raiz, nombre: string) =>
  raiz.root.find(
    (n) => n.props.accessibilityLabel === nombre && typeof n.props.onPress === 'function' && !!n.props.accessibilityState,
  ).props.accessibilityState.disabled;

const contratoInquilino = (id: string, unidad: string) => ({
  id, estado: 'ACTIVO', fecha_inicio: '2026-01-01T00:00:00Z', fecha_fin: '2026-12-31T00:00:00Z',
  canon_centavos: 100_000_000, dia_pago: 5, unidad: { id: `u-${id}`, nombre: unidad, tipo: 'APARTAMENTO' },
  inmueble: { id: 'i1', direccion: 'Calle 1', ciudad: 'Bogotá' }, arrendador: { nombre: 'Marta' },
});
const CONTRATOS_INQUILINO = [contratoInquilino('c1', 'Apto 101'), contratoInquilino('c2', 'Apto 102')];
const arreglo = (extra: object = {}) => ({
  tipo: 'ARREGLO', contrato_id: 'c2', unidad_id: 'u-c2', unidad: 'Apto 102', descripcion: 'Gotea la llave',
  urgencia: 'ALTO', opciones_contrato: [], emergencia: false, ...extra,
});

describe('contrato en una frase', () => {
  it('frase → borrador → formulario → crear, y el chat lo marca como creado', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Contrato por revisar', 'Aún no se ha creado', 'Apto 101', 'Nombre Apellido', '$1.200.000 al mes',
        '1 de noviembre de 2026 a 31 de octubre de 2027', 'El 5 de cada mes', 'Hasta el 5 de noviembre de 2026',
        'Falta: la cédula del inquilino y el teléfono del inquilino. Lo completas en el formulario.',
      ]),
    );
    await tocar(raiz, 'Revisar contrato');
    // Nada del borrador viaja en la URL, y la memoria lo suelta apenas lo recibe la pantalla.
    expect(mockNav.pila[1]).toEqual({ pathname: '/contrato/nuevo', params: { desde: 'asistente' } });
    expect(leerEntrega('CONTRATO')).toBeNull();
    expect(enviosAlServidor()).toEqual([]);

    expect(paso(raiz)).toContain('Paso 2');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe('Nombre Apellido');
    await escribirEn(raiz, 'Cédula', '1020304050');
    await escribirEn(raiz, 'Celular', '3001234567');
    for (let i = 0; i < 5; i += 1) await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Ver el contrato completo');
    await tocar(raiz, 'Crear contrato');

    expect(enviosAlServidor()).toHaveLength(1);
    expect(enviosAlServidor()[0][1]).toMatchObject({
      unidad_id: 'u1', canon_centavos: 120_000_000, dia_pago: 5, forma_pago: 'Transferencia',
      datos_recaudo: 'Llave Bre-B: 3105550101', fecha_inicio: '2026-11-01', fecha_fin: '2027-10-31',
      inquilino_nuevo: { nombre: 'Nombre Apellido', cedula: '1020304050', telefono: '3001234567' },
    });
    await act(async () => mockRouter.back());
    await esperar();
    expect(textosDe(raiz)).toContain('Contrato creado');
    expect(hayBoton(raiz, 'Revisar contrato')).toBe(false);
    expect(hayBoton(raiz, 'Ver contrato')).toBe(true);
  });

  it('sin unidad: se elige en el chat, sin otro mensaje, y la ocupada lo dice', async () => {
    borradorDelServidor = SIN_UNIDAD;
    contratos = [contratoListaEjemplo({ id: 'c9', estado: 'ACTIVO', fecha_inicio: '2026-01-01T00:00:00Z', fecha_fin: '2027-02-28T00:00:00Z', unidad: { id: 'u2', nombre: 'Apto 102', tipo: 'APARTAMENTO' } })];
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Elige la unidad', expect.stringContaining('Ya tiene contrato')]));
    await tocar(raiz, 'Apto 102, Calle 1, Ya tiene contrato');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz)).toContain('Unidad elegida');
    expect(textosDe(raiz).join(' ')).not.toContain('la unidad,');
    await tocar(raiz, 'Revisar contrato');
    expect(paso(raiz)).toContain('Paso 2');
    await escribirEn(raiz, 'Cédula', '1020304050');
    await escribirEn(raiz, 'Celular', '3001234567');
    await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Siguiente');
    // La unidad está ocupada hasta febrero de 2027, pero el inicio lo dijo la persona.
    expect(raiz.root.findAllByProps({ testID: 'fecha-inicio' })[0].props.children).toBe('1 de noviembre de 2026');
  });

  it('elegir la unidad ya en el formulario tampoco cambia el inicio que dijo la persona', async () => {
    borradorDelServidor = SIN_UNIDAD;
    contratos = [contratoListaEjemplo({ id: 'c9', estado: 'ACTIVO', fecha_inicio: '2026-01-01T00:00:00Z', fecha_fin: '2027-02-28T00:00:00Z', unidad: { id: 'u2', nombre: 'Apto 102', tipo: 'APARTAMENTO' } })];
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    await tocar(raiz, 'Revisar contrato');
    expect(paso(raiz)).toContain('Paso 1');
    await tocar(raiz, 'Apto 102');
    await escribirEn(raiz, 'Cédula', '1020304050');
    await escribirEn(raiz, 'Celular', '3001234567');
    await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Siguiente');
    expect(raiz.root.findAllByProps({ testID: 'fecha-inicio' })[0].props.children).toBe('1 de noviembre de 2026');
  });

  it('un segundo borrador reemplaza al primero, que queda sin botones', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz, 'una');
    await preguntar(raiz, 'otra');
    expect(textosDe(raiz).filter((t) => t === 'Reemplazado por uno más reciente')).toHaveLength(1);
    expect(textosDe(raiz).filter((t) => t === 'Revisar contrato')).toHaveLength(1);
  });
});

describe('guardar el borrador', () => {
  it('queda cifrado en el teléfono, se retoma aunque falte la unidad y el botón lleva a Contratos', async () => {
    borradorDelServidor = SIN_UNIDAD;
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(textosDe(raiz)).toContain('Guardarlo lo deja en este teléfono; no crea el contrato.');
    await tocar(raiz, 'Guardar borrador');
    expect(guardado()).toMatchObject({ arrendadorId: 'a1', paso: 0, datos: { unidadId: null, nombre: 'Nombre Apellido', documento: '' } });
    expect(enviosAlServidor()).toEqual([]);
    expect(hayBoton(raiz, 'Guardar borrador')).toBe(false);
    await tocar(raiz, 'Guardado en Contratos');
    expect(mockNav.pila[1].pathname).toBe('/contratos-arrendador');

    await act(async () => mockRouter.replace('/contrato/nuevo?continuar=1'));
    await esperar();
    expect(paso(raiz)).toContain('Paso 1');
    await tocar(raiz, 'Apto 101');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe('Nombre Apellido');
  });

  it('con otro guardado pregunta antes de reemplazar, y si se deja no cambia nada', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz, 'una');
    await tocar(raiz, 'Guardar borrador');
    const primero = guardado().delAsistente;
    borradorDelServidor = contrato({ inquilino_nombre: 'Otra Persona' });
    await preguntar(raiz, 'otra');
    await tocar(raiz, 'Guardar borrador');
    expect(guardado().delAsistente).toBe(primero);
    await tocar(raiz, 'Dejar el que está');
    expect(guardado().delAsistente).toBe(primero);
    await tocar(raiz, 'Guardar borrador');
    await tocar(raiz, 'Reemplazar el guardado');
    expect(guardado().datos.nombre).toBe('Otra Persona');
    expect(hayBoton(raiz, 'Guardado en Contratos')).toBe(true);
  });

  it('si el teléfono no lo guarda, lo dice y sigue sin guardar', async () => {
    mockGuardarFalla = true;
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    await tocar(raiz, 'Guardar borrador');
    expect(textosDe(raiz)).toContain('No pudimos guardar el borrador en este teléfono.');
    expect(hayBoton(raiz, 'Guardar borrador')).toBe(true);
  });

  it('«Revisar contrato» con otro guardado: usar el nuevo lo conserva, incluso después de crear', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz, 'una');
    await tocar(raiz, 'Guardar borrador');
    const antes = mockLlavero.get(CLAVE_BORRADOR);
    borradorDelServidor = contrato({ inquilino_nombre: 'Otra Persona' });
    await preguntar(raiz, 'otra');
    await tocar(raiz, 'Revisar contrato');
    expect(mockNav.pila).toHaveLength(1);
    await tocar(raiz, 'Usar el nuevo');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe('Otra Persona');
    await escribirEn(raiz, 'Cédula', '1020304050');
    await escribirEn(raiz, 'Celular', '3001234567');
    for (let i = 0; i < 5; i += 1) await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Ver el contrato completo');
    await tocar(raiz, 'Crear contrato');
    expect(enviosAlServidor()).toHaveLength(1);
    expect(mockLlavero.get(CLAVE_BORRADOR)).toBe(antes);
  });

  it('al salir del nuevo con otro guardado: avisa que lo reemplaza, y salir sin guardar no lo borra', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz, 'una');
    await tocar(raiz, 'Guardar borrador');
    const antes = mockLlavero.get(CLAVE_BORRADOR);
    await preguntar(raiz, 'otra');
    await tocar(raiz, 'Revisar contrato');
    await tocar(raiz, 'Usar el nuevo');
    await tocar(raiz, 'Guardar y seguir después');
    expect(textosDe(raiz).join(' ')).toContain('Ya tienes otro guardado');
    await tocar(raiz, 'Salir sin guardar');
    expect(mockNav.pila).toHaveLength(1);
    expect(mockLlavero.get(CLAVE_BORRADOR)).toBe(antes);
  });

  it('«Continuar el guardado» abre ese, y crearlo lo borra y marca su mensaje', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz, 'una');
    await tocar(raiz, 'Guardar borrador');
    borradorDelServidor = contrato({ inquilino_nombre: 'Otra Persona' });
    await preguntar(raiz, 'otra');
    await tocar(raiz, 'Revisar contrato');
    await tocar(raiz, 'Continuar el guardado');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe('Nombre Apellido');
    await escribirEn(raiz, 'Cédula', '1020304050');
    await escribirEn(raiz, 'Celular', '3001234567');
    for (let i = 0; i < 5; i += 1) await tocar(raiz, 'Siguiente');
    await tocar(raiz, 'Ver el contrato completo');
    await tocar(raiz, 'Crear contrato');
    expect(guardado()).toBeNull();
    await act(async () => mockRouter.back());
    expect(textosDe(raiz).filter((t) => t === 'Contrato creado')).toHaveLength(1);
    expect(hayBoton(raiz, 'Revisar contrato')).toBe(true);
  });
});

describe('«Escribirlo en una frase»', () => {
  it('abre el asistente con un ejemplo editable, sin enviarlo', async () => {
    const { raiz } = await abrir('/contrato/nuevo');
    await tocar(raiz, 'Escribirlo en una frase');
    expect(mockNav.pila).toEqual([{ pathname: '/asistente-arrendador', params: {} }]);
    expect(campoDe(raiz, 'Escribe tu pregunta')?.props.value).toMatch(/^Arrienda /);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('no aparece si la IA está apagada, si ya avanzó o si el contrato viene del chat', async () => {
    const { raiz } = await abrir('/contrato/nuevo');
    await tocar(raiz, 'Apto 101');
    await tocar(raiz, 'Atrás');
    expect(paso(raiz)).toContain('Paso 1');
    expect(hayBoton(raiz, 'Escribirlo en una frase')).toBe(false);

    const normal = mockGet.getMockImplementation()!;
    mockGet.mockImplementation(async (ruta: string) =>
      ruta === '/auth/capacidades' ? { ia: { activa: false } } : normal(ruta),
    );
    const sinIa = await abrir('/contrato/nuevo');
    expect(hayBoton(sinIa.raiz, 'Escribirlo en una frase')).toBe(false);
  });
});

it('cerrar sesión con un borrador pendiente no deja nada en memoria', async () => {
  const { raiz, controlador } = await abrir('/asistente-arrendador');
  await preguntar(raiz);
  await act(async () => controlador.cerrarSesion());
  expect(leerAsistente(duenoDe('arrendador', 'a1')).mensajes).toEqual([]);
  expect(leerEntrega('CONTRATO')).toBeNull();
});

describe('cobros preparados', () => {
  it('«Escribir» abre WhatsApp con el mensaje de Cobrar, uno a la vez, y al volver señala el que sigue', async () => {
    borradorDelServidor = cobros('c1', 'c2', 'c3');
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Cobros listos para enviar', 'Aún no se ha enviado', '$3.000.000', '1 mes · 27 días de mora',
        'Sin teléfono válido', 'Quedan 2 contratos por fuera de esta lista.',
      ]),
    );
    // Preparar no abre nada.
    expect(abrirUrl).not.toHaveBeenCalled();
    await tocar(raiz, 'Escribir a Persona c1');
    expect(abrirUrl).toHaveBeenCalledTimes(1);
    const url = decodeURIComponent(abrirUrl.mock.calls[0][0]);
    expect(url).toContain('https://wa.me/573001234567?text=Hola Persona, te escribo por el arriendo de Unidad c1, Calle 1.');
    // Todavía no ha vuelto: no se da por abierto.
    expect(textosDe(raiz)).toContain('Aún no se ha enviado');
    await volverALaApp();
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Abierto', 'Sigue', 'Abierto en WhatsApp: 1 de 3']));
    expect(abrirUrl).toHaveBeenCalledTimes(1);
    // Solo queda anotado que se abrió: ni el texto ni que se envió.
    expect(enviosAlServidor()).toEqual([
      ['/contratos/c1/avisos-cobro', { medio: 'WHATSAPP' }],
    ]);

    // La misma regla de una vez al día vale en Cobrar.
    await tocar(raiz, 'Ver todos en Pagos');
    expect(mockNav.pila.at(-1)?.pathname).toBe('/pagos-arrendador');
    for (const [id, yaAbierto] of [['c1', true], ['c2', false]] as const) {
      await act(async () => mockRouter.replace({ pathname: '/cobrar', params: { contratoId: id } }));
      await esperar();
      expect(textosDe(raiz).includes(TEXTO_YA_ABIERTO_HOY)).toBe(yaAbierto);
    }
    // Y al volver al chat el recorrido sigue donde iba.
    await act(async () => mockRouter.back());
    await esperar();
    expect(textosDe(raiz)).toContain('Abierto en WhatsApp: 1 de 3');
  });

  it('si solo había uno, al volver queda «Abierto en WhatsApp»', async () => {
    borradorDelServidor = cobros('c1');
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    await tocar(raiz, 'Escribir a Persona c1');
    await volverALaApp();
    expect(textosDe(raiz)).toContain('Abierto en WhatsApp');
    expect(textosDe(raiz)).not.toContain('Cobros listos para enviar');
  });

  it('el que ya no debe no se puede escribir, y manda el saldo de ahora', async () => {
    panel = panelCon(moroso('c2', '3109998888', { monto_centavos: 40_000_000 }));
    borradorDelServidor = cobros('c1', 'c2');
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Ya no debe: no hace falta escribirle.', '$400.000']));
    expect(raiz.root.findAllByProps({ accessibilityLabel: 'Escribir a Persona c1' })).toHaveLength(0);
    await tocar(raiz, 'Escribir a Persona c2');
    expect(decodeURIComponent(abrirUrl.mock.calls[0][0])).toContain('$400.000');
  });

  it('con la lista del Panel recortada no afirma que ya pagó', async () => {
    panel = { ...panelCon(moroso('c2', '3109998888')), mora: { contratos: 60, periodos: 60, total_centavos: 1 } };
    borradorDelServidor = cobros('c1');
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(textosDe(raiz)).toContain('No pudimos confirmar si aún debe. Míralo en Pagos.');
  });

  it('fuera de horario no deja escribir', async () => {
    fijarReloj('2026-10-04T17:00:00Z'); // domingo
    borradorDelServidor = cobros('c1');
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    expect(deshabilitado(raiz, 'Escribir a Persona c1')).toBe(true);
    expect(textosDe(raiz).join(' ')).toContain('Ley 2300');
  });

  it('si WhatsApp no abre, lo dice y no lo marca', async () => {
    abrirUrl.mockRejectedValue(new Error('x'));
    borradorDelServidor = cobros('c1');
    const { raiz } = await abrir('/asistente-arrendador');
    await preguntar(raiz);
    await tocar(raiz, 'Escribir a Persona c1');
    await volverALaApp();
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['No pudimos abrir WhatsApp.', 'Aún no se ha enviado']));
  });
});

describe('arreglo preparado', () => {
  it('se elige la unidad en el chat, se revisa y se envía a ese contrato', async () => {
    borradorDelServidor = arreglo({
      contrato_id: null, unidad_id: null, unidad: null,
      opciones_contrato: CONTRATOS_INQUILINO.map((c) => ({
        contrato_id: c.id, unidad_id: c.unidad.id, unidad: c.unidad.nombre, direccion: 'Calle 1',
      })),
    });
    const { raiz } = await abrir('/asistente', INQUILINO);
    await preguntar(raiz);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Solicitud por revisar', 'Aún no se ha enviado', 'Urgente']));
    expect(deshabilitado(raiz, 'Revisar solicitud')).toBe(true);
    await tocar(raiz, 'Apto 102, Calle 1');
    await tocar(raiz, 'Revisar solicitud');
    expect(mockNav.pila[1]).toEqual({ pathname: '/nueva-solicitud', params: { desde: 'asistente' } });
    expect(leerEntrega('ARREGLO')).toBeNull();
    expect(campoDe(raiz, 'Cuéntale a tu arrendador')?.props.value).toBe('Gotea la llave');
    expect(mockSubir).not.toHaveBeenCalled();
    await tocar(raiz, 'Enviar');
    expect(mockSubir).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockSubir.mock.calls[0])).toContain('u-c2');
    await tocar(raiz, 'Volver al asistente');
    expect(textosDe(raiz)).toContain('Solicitud enviada');
    expect(hayBoton(raiz, 'Revisar solicitud')).toBe(false);
  });

  it('salir sin enviar no lo marca como enviado', async () => {
    borradorDelServidor = arreglo();
    const { raiz } = await abrir('/asistente', INQUILINO);
    await preguntar(raiz);
    await tocar(raiz, 'Revisar solicitud');
    await act(async () => mockRouter.back());
    await esperar();
    expect(textosDe(raiz)).toContain('Aún no se ha enviado');
  });

  it('una emergencia va antes del texto y las llamadas abren el teléfono sin marcar', async () => {
    textoDelServidor = 'Si hay peligro, llama primero al 123, o al 164 si es gas.\nPreparé la solicitud.\nHuele a gas.';
    borradorDelServidor = arreglo({ emergencia: true });
    const { raiz } = await abrir('/asistente', INQUILINO);
    await preguntar(raiz);
    const orden = raiz.root
      .findAll((n) => typeof n.type === 'string')
      .map((n) => n.props.accessibilityLabel ?? n.props.children)
      .filter((x): x is string => typeof x === 'string');
    const aviso = orden.indexOf(TEXTO_EMERGENCIA);
    expect(aviso).toBeGreaterThan(-1);
    expect(aviso).toBeLessThan(orden.findIndex((e) => e.startsWith('Asistente: ')));
    expect(orden.indexOf('Llamar al 164')).toBeLessThan(orden.findIndex((e) => e.startsWith('Asistente: ')));
    await tocar(raiz, 'Llamar al 123');
    await tocar(raiz, 'Llamar al 164');
    expect(abrirUrl.mock.calls).toEqual([['tel:123'], ['tel:164']]);
  });

  it('el aviso sale también si el servidor no preparó una solicitud', async () => {
    textoDelServidor = 'Si hay peligro, llama primero al 123, o al 164 si es gas.\nNo tienes un contrato activo.';
    borradorDelServidor = null;
    const { raiz } = await abrir('/asistente', INQUILINO);
    await preguntar(raiz);
    expect(hayBoton(raiz, 'Llamar al 123')).toBe(true);
  });

  it('el campo del servidor manda: con true sale aunque no haya solicitud ni la frase', async () => {
    textoDelServidor = 'Sal del apartamento y no prendas luces.';
    borradorDelServidor = null;
    emergenciaDelServidor = true;
    const { raiz } = await abrir('/asistente', INQUILINO);
    await preguntar(raiz);
    expect(hayBoton(raiz, 'Llamar al 123')).toBe(true);
    expect(hayBoton(raiz, 'Llamar al 164')).toBe(true);
  });

  it('y con false no sale, aunque la respuesta nombre el 123', async () => {
    textoDelServidor = 'Si algún día hay peligro, llama primero al 123.';
    borradorDelServidor = null;
    emergenciaDelServidor = false;
    const { raiz } = await abrir('/asistente', INQUILINO);
    await preguntar(raiz);
    expect(hayBoton(raiz, 'Llamar al 123')).toBe(false);
  });
});

describe('compatibilidad', () => {
  it('un servidor anterior, sin los campos nuevos, funciona como antes', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    mockPost.mockResolvedValue({ respuesta: 'Hola.', acciones: [], herramientas_usadas: [] });
    await preguntar(raiz);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Hola.', 'Consultado a las 12:00 p. m.']));
  });

  it('un tipo de borrador o de tarjeta desconocido se ignora y el texto sale completo', async () => {
    const { raiz } = await abrir('/asistente-arrendador');
    mockPost.mockResolvedValue({
      respuesta: 'Uno.\nDos.', acciones: [], herramientas_usadas: [], borrador: { tipo: 'OTRO' }, tarjetas: [{ tipo: 'MAPA' }],
    });
    await preguntar(raiz);
    expect(textosDe(raiz)).toContain('Uno.\nDos.');
    expect(raiz.root.findAllByProps({ testID: 'borrador-asistente' })).toHaveLength(0);
  });
});
