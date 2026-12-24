// R4-E (rediseño): estado de cuenta del arrendador y pantallas de acción del contrato. Cada pantalla de
// acción: resumen arriba de lo que va a pasar, campos con la etiqueta afuera, acción principal en la
// barra fija y solo se ofrece cuando el servidor lo permite (los mismos booleanos del detalle). La vista
// del estado de cuenta compartida con el inquilino no cambia sin las opciones nuevas.
import type { ReactElement } from 'react';
import { Alert } from 'react-native';
import { act } from 'react-test-renderer';

import AvisoPantalla from '../../app/(arrendador)/contrato/[id]/aviso';
import Corregir from '../../app/(arrendador)/contrato/[id]/corregir';
import CorregirInquilino from '../../app/(arrendador)/contrato/[id]/corregir-inquilino';
import EstadoCuentaPantalla from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import Incremento from '../../app/(arrendador)/contrato/[id]/incremento';
import Prorroga from '../../app/(arrendador)/contrato/[id]/prorroga';
import Terminacion from '../../app/(arrendador)/contrato/[id]/terminacion';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type {
  ContratoDetalle,
  EstadoCuenta,
  PeriodoCuenta,
  ResumenTerminacionContrato,
} from '../api/contratos';
import {
  botonDe,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import { formatearFechaLarga } from '../utilidades/fechas';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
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
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: () => <View /> };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: async () => true }));
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => <View testID="selector-fecha" {...props} />,
  };
});
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const TERMINACION_NINGUNA: ResumenTerminacionContrato = {
  estado: 'NINGUNA',
  solicitada_por: null,
  solicitada_en: null,
  motivo: null,
  fecha_efectiva: null,
  confirmada_por: null,
  confirmada_en: null,
  puede_confirmar: false,
  puede_cancelar: false,
};

// Fechas fijas del contrato (no relativas a hoy); el reloj se fija en cada prueba.
const BASE: ContratoDetalle = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2025-10-01T00:00:00.000Z',
  fecha_fin: '2027-09-30T00:00:00.000Z',
  canon_centavos: 100_000_000,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  dia_pago: 5,
  forma_pago: 'Transferencia',
  datos_recaudo: 'Bancolombia 123',
  deposito_centavos: null,
  datos_fiador_o_poliza: null,
  condicionesParticularesTexto: null,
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
  terminacion_anticipada: TERMINACION_NINGUNA,
};

const periodo = (mes: string, estado: PeriodoCuenta['estado']): PeriodoCuenta => ({
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  fechaLimite: `2026-${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: estado === 'PAGADO' ? 100_000_000 : 0,
});

const datos: { detalle: ContratoDetalle | Error; cuenta: EstadoCuenta | Error } = {
  detalle: BASE,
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
const porEtiqueta = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find((n) => n.props.accessibilityLabel === etiqueta && !!n.props.onPress);
const tocar = (raiz: Raiz, etiqueta: string) =>
  act(async () => {
    porEtiqueta(raiz, etiqueta).props.onPress();
  });
const elegirFecha = async (raiz: Raiz, etiqueta: string, fecha: Date) => {
  await tocar(raiz, etiqueta);
  const selector = raiz.root.findAll((n) => n.props.testID === 'selector-fecha')[0];
  await act(async () => selector.props.onChange({ type: 'set' }, fecha));
};
const alertaFalsa = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
const noEncontrado = () =>
  new ErrorApi({ status: 404, codigo: 'CONTRATO_NO_ENCONTRADO', mensaje: 'x' });

/** El botón vive en la barra fija, no en el contenido que se desplaza (R1-B). */
const enBarraFija = (raiz: Raiz, titulo: string) => {
  const barras = raiz.root.findAll((n) => n.props.testID === 'accion-fija');
  if (barras.length === 0) return false;
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: (typeof barras)[number]) =>
    n.findAll((h) => h.props.children === titulo).length > 0;
  return tiene(barras[0]) && !tiene(desplazable);
};

/** Nodos nativos con ese testID (sin el componente que lo envuelve, que repite las props). */
const porTestID = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

/** Los meses del edificio de pagos, como los lee el lector: «septiembre: Debe». */
const ventanasDe = (raiz: Raiz) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && /^mes-\d{4}/.test(String(n.props.testID ?? '')))
    .map((n) => n.props.accessibilityLabel as string);

/** Lo que va a pasar, como lo lee el lector: «Empieza: El 2 de octubre de 2026». */
const filasResumen = (raiz: Raiz) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && n.props.accessible === true)
    .map((n) => String(n.props.accessibilityLabel ?? ''))
    .filter((t) => t.includes(': '));

const montar = async (pantalla: ReactElement) => {
  const r = await renderizarPantalla(pantalla);
  await esperar();
  return r;
};

afterEach(restaurarReloj);
beforeEach(() => {
  fijarReloj();
  jest.restoreAllMocks();
  for (const m of [mockGet, mockPost, mockPatch, mockPush, mockBack, mockReplace]) m.mockReset();
  mockParams = { id: 'c1' };
  datos.detalle = BASE;
  datos.cuenta = { estadoPago: 'al_dia', periodos: [] };
  mockGet.mockImplementation(async (ruta: string) => {
    const responder = <T,>(v: T | Error): T => {
      if (v instanceof Error) throw v;
      return v;
    };
    if (ruta === '/contratos/c1') return responder(datos.detalle);
    if (ruta === '/contratos/c1/estado-cuenta') return responder(datos.cuenta);
    if (ruta === '/contratos/c1/documentos') return [];
    if (ruta === '/contratos') return [];
    // P1-A2 (B-90): las pantallas de incremento y prórroga piden su vista previa al abrirse.
    if (ruta.startsWith('/contratos/c1/incremento/vista-previa')) {
      return {
        canon_actual_centavos: 100_000_000,
        canon_nuevo_centavos: 104_000_000,
        porcentaje: 4,
        fecha_efectiva: '2026-10-02T00:00:00.000Z',
      };
    }
    if (ruta.startsWith('/contratos/c1/prorroga/vista-previa')) {
      return {
        fecha_fin_actual: '2027-09-30T00:00:00.000Z',
        fecha_fin_nueva: '2028-09-30T00:00:00.000Z',
        meses: 12,
      };
    }
    throw new Error(`GET inesperado ${ruta}`);
  });
});

// ---------------------------------------------------------------------------------------------------
describe('Estado de cuenta del arrendador (R4-E)', () => {
  it('lo que debe sale del estado de cuenta del servidor y hay una ventana por cada mes', async () => {
    datos.cuenta = {
      estadoPago: 'en_mora',
      periodos: [
        periodo('07', 'PAGADO'),
        periodo('08', 'PAGADO'),
        periodo('09', 'VENCIDO'),
        periodo('10', 'EN_REVISION'),
        periodo('11', 'PENDIENTE'),
      ],
    };
    const { raiz } = await montar(<EstadoCuentaPantalla />);

    // La frase cuenta los estados que dio el servidor (no se calcula ninguna mora).
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Debe septiembre', 'Son $1.000.000 en total.']),
    );
    expect(ventanasDe(raiz)).toEqual([
      'julio: Pagó',
      'agosto: Pagó',
      'septiembre: Debe',
      'octubre: Por revisar',
      'noviembre: Aún no toca',
    ]);
    // La fecha límite de cada mes se ve al tocarlo.
    await act(async () => porEtiqueta(raiz, 'septiembre: Debe').props.onPress());
    await esperar();
    expect(textosDe(raiz)).toContain('Fecha límite: 5 de septiembre de 2026');
  });

  it('sin períodos: estado vacío que explica qué verá aquí', async () => {
    const { raiz } = await montar(<EstadoCuentaPantalla />);
    const textos = textosDe(raiz);
    expect(textos).toContain('Todavía no hay meses por pagar');
    expect(textos).toContain('Cuando empiece el contrato, verás aquí cada mes.');
    expect(ventanasDe(raiz)).toHaveLength(0);
  });

  it('404: "No encontrado" y Volver', async () => {
    datos.cuenta = noEncontrado();
    const { raiz } = await montar(<EstadoCuentaPantalla />);
    expect(textosDe(raiz)).toContain('No encontrado');
    expect(textosDe(raiz)).toContain('Este contrato no existe o no tienes acceso a él.');
    await pulsar(raiz, 'Volver');
    expect(mockBack).toHaveBeenCalled();
  });

  it('error con Reintentar', async () => {
    datos.cuenta = new ErrorSinConexion();
    const { raiz } = await montar(<EstadoCuentaPantalla />);
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
    datos.cuenta = { estadoPago: 'al_dia', periodos: [periodo('10', 'PENDIENTE')] };
    await pulsar(raiz, 'Reintentar');
    expect(ventanasDe(raiz)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------------------------------
// Estados comunes de cada pantalla de acción: 404, error con Reintentar, permitida y no permitida.
const PANTALLAS: {
  nombre: string;
  elemento: () => ReactElement;
  accion: string;
  /** Las cuatro acciones legales (RD5-6): la casilla de acuerdo va en el pie, junto al botón. */
  casilla?: boolean;
  /** Un contrato con el que el servidor NO permite la acción (los mismos booleanos del detalle). */
  noPermitido: ContratoDetalle;
}[] = [
  {
    nombre: 'Incremento',
    elemento: () => <Incremento />,
    accion: 'Subir el arriendo',
    casilla: true,
    noPermitido: { ...BASE, estado: 'PROGRAMADO' },
  },
  {
    nombre: 'Prórroga',
    elemento: () => <Prorroga />,
    accion: 'Alargar el contrato',
    casilla: true,
    noPermitido: { ...BASE, estado: 'VENCIDO' },
  },
  {
    nombre: 'Aviso de no renovación',
    elemento: () => <AvisoPantalla />,
    accion: 'Dar el aviso',
    casilla: true,
    noPermitido: {
      ...BASE,
      aviso_no_renovacion: { ...BASE.aviso_no_renovacion!, puede_dar: false },
    },
  },
  {
    nombre: 'Terminación anticipada',
    elemento: () => <Terminacion />,
    accion: 'Enviar solicitud',
    casilla: true,
    noPermitido: {
      ...BASE,
      terminacion_anticipada: { ...TERMINACION_NINGUNA, estado: 'SOLICITADA' },
    },
  },
  {
    nombre: 'Corregir contrato',
    elemento: () => <Corregir />,
    accion: 'Guardar',
    noPermitido: { ...BASE, vinculado: true },
  },
  {
    nombre: 'Corregir inquilino',
    elemento: () => <CorregirInquilino />,
    accion: 'Guardar',
    noPermitido: { ...BASE, estado: 'TERMINADO_ANTICIPADAMENTE' },
  },
];

describe.each(PANTALLAS)('$nombre: estados de la pantalla (R4-E)', (p) => {
  it('permitida: la acción principal va en la barra fija', async () => {
    const { raiz } = await montar(p.elemento());
    expect(enBarraFija(raiz, p.accion)).toBe(true);
    if (p.casilla) expect(enBarraFija(raiz, 'Entiendo lo que esto significa')).toBe(true);
  });

  it('no permitida por el servidor: lo explica, no ofrece la acción y no llama', async () => {
    datos.detalle = p.noPermitido;
    const alerta = alertaFalsa();
    const { raiz } = await montar(p.elemento());
    expect(textosDe(raiz)).toContain('Esta acción no está disponible');
    expect(hayBoton(raiz, p.accion)).toBe(false);
    await pulsar(raiz, 'Volver al contrato');
    expect(mockBack).toHaveBeenCalled();
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('404: "No encontrado" y Volver', async () => {
    datos.detalle = noEncontrado();
    const { raiz } = await montar(p.elemento());
    expect(textosDe(raiz)).toContain('No encontrado');
    expect(textosDe(raiz)).toContain('Este contrato no existe o no tienes acceso a él.');
    expect(hayBoton(raiz, p.accion)).toBe(false);
  });

  it('error al cargar: Reintentar y luego la pantalla', async () => {
    datos.detalle = new ErrorSinConexion();
    const { raiz } = await montar(p.elemento());
    expect(hayBoton(raiz, p.accion)).toBe(false);
    datos.detalle = BASE;
    await pulsar(raiz, 'Reintentar');
    expect(enBarraFija(raiz, p.accion)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------
describe('Incremento: resumen y avisos (R4-E)', () => {
  it('resumen correcto antes de confirmar: canon actual → nuevo (lo calcula el servidor, con la vista previa)', async () => {
    const { raiz } = await montar(<Incremento />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Camilo pasaría a pagar',
        '$1.040.000',
        'Hoy paga $1.000.000. Son $40.000 más.',
      ]),
    );
    expect(filasResumen(raiz)).toEqual([
      'Sube: 4 %',
      'Empieza: El 2 de octubre de 2026',
      'Queda por escrito: Se genera un otrosí',
    ]);

    await tocar(raiz, 'Otro porcentaje');
    // Sin un porcentaje legible no se dice ninguna cifra nueva.
    expect(textosDe(raiz)).toContain('Escribe un porcentaje para ver cuánto pagaría.');
    expect(filasResumen(raiz)).toHaveLength(0);
    await escribirEn(raiz, 'Porcentaje', '5,5');
    expect(textosDe(raiz)).toContain('Calculando cuánto pagaría…');
  });

  it('conserva los avisos: períodos pagados con el canon anterior y el tope del IPC en vivienda', async () => {
    const { raiz } = await montar(<Incremento />);
    const textos = textosDe(raiz);
    expect(textos).toContain(
      'Si ya pagó por adelantado meses que vienen, esos quedarán debiendo la diferencia.',
    );
    expect(textos).toContain('En vivienda no puede subir más que el IPC del año anterior. La app lo calcula.');
  });

  it('éxito: lo dice y «Volver al contrato»', async () => {
    mockPost.mockResolvedValue({
      incremento_ipc: {
        id: 'i1',
        canon_anterior_centavos: 100_000_000,
        canon_nuevo_centavos: 105_000_000,
        porcentaje_ipc_aplicado: '5.00',
      },
    });
    const { raiz } = await montar(<Incremento />);
    await tocar(raiz, 'Entiendo lo que esto significa');
    await pulsar(raiz, 'Subir el arriendo');
    expect(textosDe(raiz)).toContain('Quedó la subida');
    expect(porTestID(raiz, 'resultado-accion')).not.toHaveLength(0);
    expect(textosDe(raiz)).toContain('Pasa de $1.000.000 a $1.050.000 al mes.');
    await pulsar(raiz, 'Volver al contrato');
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('Prórroga: resumen (R4-E)', () => {
  it('fecha de fin actual → nueva (la calcula el servidor, con la vista previa) y el canon no cambia', async () => {
    const { raiz } = await montar(<Prorroga />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Iría hasta septiembre de 2028',
        'Hoy termina el 30 de septiembre de 2027',
      ]),
    );
    expect(filasResumen(raiz)).toEqual([
      'Nueva fecha final: El 30 de septiembre de 2028',
      'Se alarga: 12 meses',
      'Arriendo: $1.000.000, no cambia',
      'Queda por escrito: Se genera un otrosí',
    ]);
    await tocar(raiz, 'Otro');
    // Sin meses legibles no se inventa una fecha.
    expect(filasResumen(raiz)).toContain('Nueva fecha final: Escribe los meses');
    await escribirEn(raiz, 'Meses', '18');
    expect(filasResumen(raiz)).toContain('Nueva fecha final: Calculando…');
  });
});

describe('Aviso de no renovación: resumen (R4-E)', () => {
  it('fecha de fin y lo que pasa al llegar; el motivo con la etiqueta afuera', async () => {
    const { raiz } = await montar(<AvisoPantalla />);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Termina el 30 de septiembre de 2027',
        'Al llegar la fecha de fin, el contrato vencerá y no se prorrogará.',
      ]),
    );
    expect(filasResumen(raiz)).toEqual([
      'Hoy: Camilo recibe el aviso',
      'Hasta septiembre de 2027: Todo sigue igual',
      'Ese día: El contrato se acaba',
    ]);
    expect(campoDe(raiz, 'Motivo (opcional)')).toBeDefined();
    expect(textosDe(raiz)).toContain('Motivo (opcional)');
  });
});

describe('Terminación anticipada: advertencia y resumen (R4-E)', () => {
  it('la advertencia obligatoria sigue completa', async () => {
    const { raiz } = await montar(<Terminacion />);
    expect(textosDe(raiz)).toContain(
      'Esto es una terminación por mutuo acuerdo. No reemplaza el aviso escrito ni las causales de una terminación unilateral (Ley 820, arts. 22 a 24).',
    );
  });

  it('resumen: fecha de fin actual → fecha efectiva elegida, y la otra parte confirma', async () => {
    const { raiz } = await montar(<Terminacion />);
    expect(textosDe(raiz)).toContain('Hoy va hasta el 30 de septiembre de 2027.');
    expect(filasResumen(raiz)).toEqual([
      'Primero: Camilo recibe tu solicitud',
      'Después: Debe aceptarla',
      `Al final: El contrato termina el ${formatearFechaLarga(HOY_PRUEBAS)}`,
    ]);
    await elegirFecha(raiz, 'Fecha en que termina', new Date(2026, 11, 15));
    expect(filasResumen(raiz)).toContain('Al final: El contrato termina el 15 de diciembre de 2026');
  });
});

describe('Corregir contrato (R4-E)', () => {
  it('sin cambios: no llama al servidor', async () => {
    const { raiz } = await montar(<Corregir />);
    await pulsar(raiz, 'Guardar');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('No hiciste ningún cambio.');
  });

  it('secciones con encabezado; en vivienda no hay depósito y en comercial sí', async () => {
    const { raiz } = await montar(<Corregir />);
    const encabezados = raiz.root
      .findAll(
        (n) => n.props.accessibilityRole === 'header' && typeof n.props.children === 'string',
      )
      .map((n) => n.props.children);
    expect(encabezados).toEqual(
      expect.arrayContaining(['El arriendo', 'Fechas', 'Respaldo y reglas']),
    );
    expect(campoDe(raiz, 'Depósito (opcional)')).toBeUndefined();
    raiz.unmount();

    datos.detalle = { ...BASE, tipo_plantilla: 'LOCAL_COMERCIAL' };
    const otra = await montar(<Corregir />);
    expect(campoDe(otra.raiz, 'Depósito (opcional)')).toBeDefined();
  });

  it('envía solo lo que cambió', async () => {
    mockPatch.mockResolvedValue({ contrato: BASE, documento: { version: 2 } });
    const { raiz } = await montar(<Corregir />);
    await escribirEn(raiz, 'Forma de pago', 'Efectivo');
    await pulsar(raiz, 'Guardar');
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/contratos/c1', { forma_pago: 'Efectivo' });
  });
});

describe('Corregir inquilino (R4-E)', () => {
  it('avisa a la vista que cambiar la cédula invalida el código anterior', async () => {
    const { raiz } = await montar(<CorregirInquilino />);
    expect(textosDe(raiz)).toContain(
      'Si la cambias, se crea un código nuevo y el anterior deja de servir.',
    );
  });

  it('sin cambios: no llama al servidor', async () => {
    const { raiz } = await montar(<CorregirInquilino />);
    await pulsar(raiz, 'Guardar');
    expect(mockPatch).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('No hiciste ningún cambio.');
  });
});
