// Portal del inquilino, acciones y perfil (E6-B, rediseño R4-B): «Me quiero ir»,
// terminación anticipada, aviso de no renovación, verificación tras "sin respuesta", 409, y Mi perfil
// (nombre, teléfono y foto de cédula). Las acciones principales van en la barra fija.
import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { Alert, Text } from 'react-native';
import { act, type ReactTestInstance } from 'react-test-renderer';

import MasInquilino from '../../app/(inquilino)/(pestanas)/mas';
import AvisoInquilino from '../../app/(inquilino)/mi-contrato/[id]/aviso';
import MiContrato from '../../app/(inquilino)/mi-contrato/[id]/index';
import TerminacionInquilino from '../../app/(inquilino)/mi-contrato/[id]/terminacion';
import MeQuieroIr from '../../app/(inquilino)/mi-contrato/[id]/irme';
import MiPerfilInquilino from '../../app/(inquilino)/mi-perfil';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import type { ContratoInquilinoDetalle, PerfilInquilino } from '../api/inquilino';
import { useAccionContrato } from '../contratos/useAccionContrato';
import {
  ContratoSeleccionadoProvider,
  useContratoSeleccionado,
} from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import {
  botonDe,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  textosDe,
} from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';
import { formatearFechaLarga, hoyBogota } from '../utilidades/fechas';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockSubir = jest.fn();
const mockElegir = jest.fn();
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
  useNavigation: () => ({ addListener: () => () => undefined }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View accessibilityLabel="Cargando" /> };
});
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: async () => true }));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
    delete: jest.fn(),
    subirArchivo: (...a: unknown[]) => mockSubir(...a),
  },
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: (...a: unknown[]) => mockElegir(...a),
}));

const sesion: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

// ---- Datos ----

const NINGUNA = {
  estado: 'NINGUNA',
  solicitada_por: null,
  solicitada_en: null,
  motivo: null,
  fecha_efectiva: null,
  confirmada_por: null,
  confirmada_en: null,
  puede_confirmar: false,
  puede_cancelar: false,
} as const;
const SOLICITADA_POR_ARRENDADOR = {
  ...NINGUNA,
  estado: 'SOLICITADA',
  solicitada_por: 'ARRENDADOR',
  solicitada_en: '2026-10-01T15:00:00.000Z',
  motivo: 'Venta del inmueble',
  fecha_efectiva: '2026-11-30T00:00:00.000Z',
  puede_confirmar: true,
} as const;
const SOLICITADA_POR_INQUILINO = {
  ...SOLICITADA_POR_ARRENDADOR,
  solicitada_por: 'INQUILINO',
  motivo: 'Me mudo de ciudad',
  puede_confirmar: false,
  puede_cancelar: true,
} as const;
const AVISO_NINGUNO = {
  estado: 'NINGUNO',
  dado_por: null,
  dado_en: null,
  motivo: null,
  puede_dar: true,
  puede_cancelar: false,
} as const;
const AVISO_PROPIO = {
  estado: 'DADO',
  dado_por: 'INQUILINO',
  dado_en: '2026-09-01T15:00:00.000Z',
  motivo: null,
  puede_dar: false,
  puede_cancelar: true,
} as const;

const detalle = (extra: Partial<ContratoInquilinoDetalle> = {}): ContratoInquilinoDetalle => ({
  contratoId: 'c1',
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO', foto_principal_url: null },
  estado: 'ACTIVO',
  programado: false,
  canon_centavos: 150_000_000,
  dia_pago: 5,
  forma_pago: 'Transferencia',
  deposito_centavos: null,
  datos_recaudo: 'Bancolombia ahorros 123-456',
  arrendador: { nombre: 'Marta Ríos', telefono: '3001112233', llave_breb: null },
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  pdf_contrato_url: null,
  documentos: [],
  incrementos_ipc: [],
  terminacion_anticipada: NINGUNA,
  aviso_no_renovacion: AVISO_NINGUNO,
  fotos_entrega: [],
  fotos_devolucion: [],
  ...extra,
});

const PERFIL: PerfilInquilino = {
  id: 'i1',
  nombre: 'Camilo Pardo',
  cedula: '1020304050',
  telefono: '3001234567',
  correo: 'camilo@ejemplo.com',
  foto_cedula_url: null,
};

const datos: { detalle: unknown; perfil: unknown; arrendador: unknown } = {
  detalle: detalle(),
  perfil: PERFIL,
  arrendador: { id: 'c1', estado: 'ACTIVO', canon_centavos: 1, fecha_fin: 'x' },
};

function responderGet(url: string): Promise<unknown> {
  const valor =
    url === '/inquilino/contratos'
      ? [
          {
            id: 'c1',
            estado: 'ACTIVO',
            fecha_inicio: '2026-01-01T00:00:00.000Z',
            fecha_fin: '2026-12-31T00:00:00.000Z',
            unidad: { nombre: 'Apto 302', tipo: 'APARTAMENTO' },
            inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
            estado_pago: 'al_dia',
          },
        ]
      : url === '/inquilino/contratos/c1'
        ? datos.detalle
        : url === '/inquilino/perfil'
          ? datos.perfil
          : url === '/contratos/c1'
            ? datos.arrendador
            : new Error(`Ruta inesperada: ${url}`);
  return valor instanceof Error ? Promise.reject(valor) : Promise.resolve(valor);
}
const llamadasA = (ruta: string) => mockGet.mock.calls.filter(([u]) => u === ruta).length;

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
    botonDe(raiz, titulo).props.onPress();
  });
  await esperar();
};
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');
/** El botón principal vive en la barra fija, no en el contenido que se desplaza (R4-B). */
const enBarraFija = (raiz: Raiz, titulo: string) => {
  const barra = raiz.root.findByProps({ testID: 'accion-fija' });
  const desplazable = raiz.root.findAll((n) => n.props.keyboardShouldPersistTaps === 'handled')[0];
  const tiene = (n: ReactTestInstance) => n.findAll((h) => h.props.children === titulo).length > 0;
  return tiene(barra) && !tiene(desplazable);
};
/** Marca «Entiendo lo que esto significa» (v5: la casilla va pegada al botón de la acción legal). */
const marcar = async (raiz: Raiz) => {
  const casilla = raiz.root.findAll(
    (n) => n.props.testID === 'casilla-entiendo' && typeof n.props.onPress === 'function',
  )[0];
  await act(async () => casilla.props.onPress());
};
/** Marca la casilla y pulsa el botón de la acción. */
const decidir = async (raiz: Raiz, titulo: string) => {
  await marcar(raiz);
  await pulsar(raiz, titulo);
};
const dobleToque = async (raiz: Raiz, titulo: string) => {
  await marcar(raiz);
  const boton = botonDe(raiz, titulo);
  await act(async () => {
    boton.props.onPress();
    boton.props.onPress();
  });
};
let alerta: jest.SpyInstance;
/** Confirma la última alerta pulsando su botón de confirmar (el segundo). */
const confirmarAlerta = async (n = 0) => {
  await act(async () => {
    alerta.mock.calls[n][2][1].onPress();
  });
  await esperar();
};
const FOTO = { uri: 'file:///cache/c.jpg', name: 'cedula.jpg', type: 'image/jpeg' as const };

beforeEach(() => {
  jest.restoreAllMocks();
  for (const m of [
    mockGet,
    mockPost,
    mockPatch,
    mockSubir,
    mockElegir,
    mockPush,
    mockBack,
    mockReplace,
  ])
    m.mockReset();
  mockGet.mockImplementation(responderGet);
  mockPost.mockResolvedValue({});
  mockPatch.mockResolvedValue(PERFIL);
  mockParams = { id: 'c1' };
  datos.detalle = detalle();
  datos.perfil = PERFIL;
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

// ---------------------------------------------------------------------------------------------

describe('«Me quiero ir» y lo que está en curso, según los booleanos del servidor', () => {
  it('ACTIVO sin solicitud: avisar que no se renueva y pedir irse antes', async () => {
    const contrato = await montar(<MiContrato />);
    expect(hayBoton(contrato.raiz, 'Me quiero ir')).toBe(true);
    const { raiz } = await montar(<MeQuieroIr />);
    expect(hayBoton(raiz, 'Cuando se acabe')).toBe(true);
    expect(hayBoton(raiz, 'Antes de esa fecha')).toBe(true);
    for (const pantalla of [contrato.raiz, raiz]) {
      for (const t of ['Revisar la solicitud', 'Cancelar mi solicitud', 'Cancelar mi aviso']) {
        expect(hayBoton(pantalla, t)).toBe(false);
      }
    }
  });

  it.each([
    ['Mi contrato', () => <MiContrato />],
    ['Me quiero ir', () => <MeQuieroIr />],
  ])(
    'solicitud del ARRENDADOR en %s: revisarla; no se ofrece cancelar ni solicitar otra',
    async (_nombre, pantalla) => {
      datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
      const { raiz } = await montar(pantalla());
      expect(hayBoton(raiz, 'Revisar la solicitud')).toBe(true);
      expect(hayBoton(raiz, 'Cancelar mi solicitud')).toBe(false);
      expect(hayBoton(raiz, 'Antes de esa fecha')).toBe(false);
      // La información de la solicitud sigue visible.
      expect(todo(raiz)).toContain('Terminación anticipada solicitada por el arrendador');
    },
  );

  it.each([
    ['Mi contrato', () => <MiContrato />],
    ['Me quiero ir', () => <MeQuieroIr />],
  ])(
    'solicitud PROPIA en %s: "Cancelar mi solicitud"; nunca confirmar la propia',
    async (_nombre, pantalla) => {
      datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_INQUILINO });
      const { raiz } = await montar(pantalla());
      expect(hayBoton(raiz, 'Cancelar mi solicitud')).toBe(true);
      expect(hayBoton(raiz, 'Revisar la solicitud')).toBe(false);
      expect(hayBoton(raiz, 'Antes de esa fecha')).toBe(false);
    },
  );

  it('cada opción lleva su explicación', async () => {
    const { raiz } = await montar(<MeQuieroIr />);
    const t = textosDe(raiz);
    expect(t).toContain('Avisas que no renuevas');
    expect(t).toContain('Marta debe aceptar');
    expect(t).toContain('Si no avisas, se renueva solo por el mismo tiempo que tenía.');
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    const otra = await montar(<MiContrato />);
    expect(textosDe(otra.raiz)).toContain('Tú decides si la aceptas');
  });

  it.each([
    ['Mi contrato', () => <MiContrato />],
    ['Me quiero ir', () => <MeQuieroIr />],
  ])('aviso propio vigente en %s: cancelarlo y no dar otro', async (_nombre, pantalla) => {
    datos.detalle = detalle({ aviso_no_renovacion: AVISO_PROPIO });
    const { raiz } = await montar(pantalla());
    expect(hayBoton(raiz, 'Cancelar mi aviso')).toBe(true);
    expect(hayBoton(raiz, 'Cuando se acabe')).toBe(false);
  });

  it('terminación CONFIRMADA: solo información, sin acciones de terminación', async () => {
    datos.detalle = detalle({
      terminacion_anticipada: {
        ...SOLICITADA_POR_ARRENDADOR,
        estado: 'CONFIRMADA',
        confirmada_por: 'INQUILINO',
        confirmada_en: '2026-10-02T15:00:00.000Z',
        puede_confirmar: false,
      },
    });
    for (const pantalla of [<MiContrato key="c" />, <MeQuieroIr key="i" />]) {
      const { raiz } = await montar(pantalla);
      expect(todo(raiz)).toContain('Terminación anticipada confirmada por el inquilino');
      for (const t of ['Revisar la solicitud', 'Cancelar mi solicitud', 'Antes de esa fecha']) {
        expect(hayBoton(raiz, t)).toBe(false);
      }
      expect(todo(raiz)).not.toMatch(/acta|liquidaci/i);
    }
  });

  it.each(['VENCIDO', 'TERMINADO_ANTICIPADAMENTE', 'PROGRAMADO'] as const)(
    '%s: no hay acciones (aunque los booleanos vengan en true)',
    async (estado) => {
      datos.detalle = detalle({
        estado,
        terminacion_anticipada: SOLICITADA_POR_ARRENDADOR,
        aviso_no_renovacion: { ...AVISO_PROPIO, puede_dar: true },
      });
      for (const pantalla of [<MiContrato key="c" />, <MeQuieroIr key="i" />]) {
        const { raiz } = await montar(pantalla);
        for (const t of [
          'Me quiero ir',
          'Cuando se acabe',
          'Antes de esa fecha',
          'Revisar la solicitud',
          'Cancelar mi solicitud',
          'Cancelar mi aviso',
        ]) {
          expect(hayBoton(raiz, t)).toBe(false);
        }
        // La información de terminación sigue visible.
        expect(todo(raiz)).toContain('Terminación anticipada solicitada');
      }
    },
  );

  it('del contrato a «Me quiero ir», y de ahí a pedir irse antes o a avisar', async () => {
    const contrato = await montar(<MiContrato />);
    await pulsar(contrato.raiz, 'Me quiero ir');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/irme',
      params: { id: 'c1' },
    });
    const { raiz } = await montar(<MeQuieroIr />);
    await pulsar(raiz, 'Antes de esa fecha');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/terminacion',
      params: { id: 'c1' },
    });
    await pulsar(raiz, 'Cuando se acabe');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/aviso',
      params: { id: 'c1' },
    });
  });
});

describe('Confirmar la terminación (mesa de decisión)', () => {
  it('Mi contrato lleva a la pantalla de confirmar, sin enviar nada', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    const { raiz } = await montar(<MiContrato />);
    await pulsar(raiz, 'Revisar la solicitud');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/mi-contrato/[id]/terminacion',
      params: { id: 'c1' },
    });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('confirmar: dice que es irreversible, exige la casilla, POST sin cuerpo y vuelve a pedir el detalle', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    const { raiz } = await montar(<TerminacionInquilino />);
    const antes = llamadasA('/inquilino/contratos/c1');
    const t = todo(raiz);
    expect(t).toContain('irreversible');
    expect(t).toContain('si la fecha efectiva es hoy, el contrato termina de inmediato');
    expect(t).toContain('30 de noviembre de 2026');
    expect(t).toContain('Venta del inmueble');
    expect(botonDe(raiz, 'Aceptar').props.accessibilityState.disabled).toBe(true);
    await pulsar(raiz, 'Aceptar');
    expect(mockPost).not.toHaveBeenCalled();

    await marcar(raiz);
    // El servidor confirma: el contrato ya terminó (no ACTIVO).
    datos.detalle = detalle({
      estado: 'TERMINADO_ANTICIPADAMENTE',
      terminacion_anticipada: {
        ...SOLICITADA_POR_ARRENDADOR,
        estado: 'CONFIRMADA',
        confirmada_por: 'INQUILINO',
        puede_confirmar: false,
      },
    });
    await pulsar(raiz, 'Aceptar');

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith(
      '/inquilino/contratos/c1/confirmar-terminacion-anticipada',
    );
    expect(llamadasA('/inquilino/contratos/c1')).toBeGreaterThan(antes);
    expect(todo(raiz)).toContain('Aceptaste la solicitud');
    expect(todo(raiz)).toContain('El contrato termina el 30 de noviembre de 2026.');
    expect(hayBoton(raiz, 'Aceptar')).toBe(false);
  });

  it('doble toque en la confirmación: una sola llamada', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    mockPost.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<TerminacionInquilino />);
    await dobleToque(raiz, 'Aceptar');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('sin respuesta: NO da el éxito por hecho; recarga el detalle y, si cambió, confirma sin reenviar', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    mockPost.mockRejectedValue(new ErrorSinConexion());
    const { raiz } = await montar(<TerminacionInquilino />);
    const antes = llamadasA('/inquilino/contratos/c1');
    // El servidor sí la aplicó aunque la respuesta se perdió.
    datos.detalle = detalle({
      estado: 'TERMINADO_ANTICIPADAMENTE',
      terminacion_anticipada: { ...SOLICITADA_POR_ARRENDADOR, estado: 'CONFIRMADA' },
    });
    await decidir(raiz, 'Aceptar');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(llamadasA('/inquilino/contratos/c1')).toBeGreaterThan(antes);
    expect(todo(raiz)).toContain('Aceptaste la solicitud');
  });

  it('sin respuesta y sin cambio: avisa que no se aplicó y deja reintentar (no reintenta solo)', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    mockPost.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<TerminacionInquilino />);
    await decidir(raiz, 'Aceptar');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('No se aplicó. Puedes intentarlo de nuevo.');
    expect(hayBoton(raiz, 'Aceptar')).toBe(true);
  });

  it('sin respuesta y sin poder comprobar: ofrece "Verificar"', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    mockPost.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<TerminacionInquilino />);
    datos.detalle = new ErrorSinConexion();
    await decidir(raiz, 'Aceptar');
    expect(hayBoton(raiz, 'Verificar')).toBe(true);
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('409 por estado desactualizado: mensaje, refresca y ofrece "Recargar contrato"', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    mockPost.mockRejectedValueOnce(
      new ErrorApi({ status: 409, codigo: 'TERMINACION_NO_SOLICITADA', mensaje: 'x' }),
    );
    const { raiz } = await montar(<TerminacionInquilino />);
    await decidir(raiz, 'Aceptar');
    expect(todo(raiz)).toContain('No hay una solicitud de terminación pendiente.');
    expect(hayBoton(raiz, 'Recargar contrato')).toBe(true);
    const antes = llamadasA('/inquilino/contratos/c1');
    await pulsar(raiz, 'Recargar contrato');
    expect(llamadasA('/inquilino/contratos/c1')).toBeGreaterThan(antes);
  });
});

describe('Cancelar mi solicitud', () => {
  it.each([
    ['Mi contrato', () => <MiContrato />],
    ['Terminación', () => <TerminacionInquilino />],
  ])('desde %s: confirmación, POST y mensaje', async (_nombre, pantalla) => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_INQUILINO });
    const { raiz } = await montar(pantalla());
    await pulsar(raiz, 'Cancelar mi solicitud');
    expect(alerta).toHaveBeenCalledTimes(1);
    datos.detalle = detalle();
    await confirmarAlerta();
    expect(mockPost).toHaveBeenCalledWith(
      '/inquilino/contratos/c1/cancelar-terminacion-anticipada',
    );
    expect(todo(raiz)).toContain('Solicitud cancelada.');
  });
});

describe('Cancelar el aviso (desde Mi contrato)', () => {
  it('confirmación, POST sin cuerpo y mensaje', async () => {
    datos.detalle = detalle({ aviso_no_renovacion: AVISO_PROPIO });
    const { raiz } = await montar(<MiContrato />);
    await pulsar(raiz, 'Cancelar mi aviso');
    datos.detalle = detalle();
    await confirmarAlerta();
    expect(mockPost).toHaveBeenCalledWith('/inquilino/contratos/c1/cancelar-aviso-no-renovacion');
    expect(todo(raiz)).toContain('Aviso cancelado.');
  });

  it('AVISO_FUERA_DE_PLAZO se explica con la fecha que manda el servidor', async () => {
    datos.detalle = detalle({ aviso_no_renovacion: AVISO_PROPIO });
    mockPost.mockRejectedValueOnce(
      new ErrorApi({
        status: 409,
        codigo: 'AVISO_FUERA_DE_PLAZO',
        mensaje: 'x',
        detalles: { fecha_fin: '2026-12-31' },
      }),
    );
    const { raiz } = await montar(<MiContrato />);
    await pulsar(raiz, 'Cancelar mi aviso');
    await confirmarAlerta();
    expect(todo(raiz)).toContain('el contrato termina el 31/12/2026');
  });
});

describe('Pantalla de terminación: solicitar', () => {
  it('muestra la advertencia obligatoria con el texto exacto', async () => {
    const { raiz } = await montar(<TerminacionInquilino />);
    expect(textosDe(raiz)).toContain(
      'Esto es una terminación por mutuo acuerdo. No reemplaza el aviso escrito ni las causales de una terminación unilateral (Ley 820, arts. 22 a 24).',
    );
  });

  it('R4-B: "Enviar solicitud" en la barra fija; Motivo y fecha con etiqueta fuera', async () => {
    const { raiz } = await montar(<TerminacionInquilino />);
    expect(enBarraFija(raiz, 'Enviar solicitud')).toBe(true);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Motivo', '¿Qué día entregarías?']));
  });

  it('sin motivo no se envía, aunque se marque la casilla', async () => {
    const { raiz } = await montar(<TerminacionInquilino />);
    await decidir(raiz, 'Enviar solicitud');
    expect(mockPost).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Escribe el motivo de la terminación.');
  });

  it('el contador sube y el campo frena en 1000 caracteres', async () => {
    const { raiz } = await montar(<TerminacionInquilino />);
    expect(campoDe(raiz, 'Motivo')?.props.maxLength).toBe(1000);
    await escribirEn(raiz, 'Motivo', 'Me mudo');
    expect(todo(raiz)).toContain('7 / 1000');
  });

  it('dice qué va a pasar y cuándo; sin la casilla no se envía; POST con motivo recortado y fecha de hoy', async () => {
    const { raiz } = await montar(<TerminacionInquilino />);
    await escribirEn(raiz, 'Motivo', '  Me mudo de ciudad  ');
    expect(todo(raiz)).toContain(`El contrato termina el ${formatearFechaLarga(hoyBogota())}`);
    expect(todo(raiz)).toContain('Debe aceptarla');
    await pulsar(raiz, 'Enviar solicitud');
    expect(mockPost).not.toHaveBeenCalled();

    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_INQUILINO });
    await decidir(raiz, 'Enviar solicitud');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith(
      '/inquilino/contratos/c1/solicitar-terminacion-anticipada',
      { motivo: 'Me mudo de ciudad', fecha_efectiva: hoyBogota() },
    );
    expect(todo(raiz)).toMatch(/Tu solicitud ya quedó.*Marta Ríos debe aceptarla/);
  });

  it('doble toque en la confirmación: una sola llamada', async () => {
    mockPost.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<TerminacionInquilino />);
    await escribirEn(raiz, 'Motivo', 'Me mudo');
    await dobleToque(raiz, 'Enviar solicitud');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('fecha fuera de rango (400 FECHA_EFECTIVA_INVALIDA): mensaje con el rango del servidor', async () => {
    mockPost.mockRejectedValueOnce(
      new ErrorApi({
        status: 400,
        codigo: 'FECHA_EFECTIVA_INVALIDA',
        mensaje: 'x',
        detalles: { desde: '2026-10-01', hasta: '2026-12-31' },
      }),
    );
    const { raiz } = await montar(<TerminacionInquilino />);
    await escribirEn(raiz, 'Motivo', 'Me mudo');
    await decidir(raiz, 'Enviar solicitud');
    expect(todo(raiz)).toContain('La fecha efectiva debe estar entre 01/10/2026 y 31/12/2026.');
  });

  it('409 TERMINACION_YA_SOLICITADA: mensaje y "Recargar contrato"', async () => {
    mockPost.mockRejectedValueOnce(
      new ErrorApi({ status: 409, codigo: 'TERMINACION_YA_SOLICITADA', mensaje: 'x' }),
    );
    const { raiz } = await montar(<TerminacionInquilino />);
    await escribirEn(raiz, 'Motivo', 'Me mudo');
    await decidir(raiz, 'Enviar solicitud');
    expect(todo(raiz)).toContain('Ya hay una solicitud de terminación pendiente.');
    expect(hayBoton(raiz, 'Recargar contrato')).toBe(true);
  });

  it('sin respuesta: verifica recargando el detalle antes de dejar reintentar', async () => {
    mockPost.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<TerminacionInquilino />);
    await escribirEn(raiz, 'Motivo', 'Me mudo');
    const antes = llamadasA('/inquilino/contratos/c1');
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_INQUILINO });
    await decidir(raiz, 'Enviar solicitud');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(llamadasA('/inquilino/contratos/c1')).toBeGreaterThan(antes);
    expect(todo(raiz)).toMatch(/Tu solicitud ya quedó.*Marta Ríos debe aceptarla/);
  });

  it('no se ofrece solicitar si el contrato no está ACTIVO o ya hay una solicitud', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_ARRENDADOR });
    const solicitada = await montar(<TerminacionInquilino />);
    expect(campoDe(solicitada.raiz, 'Motivo')).toBeUndefined();
    expect(todo(solicitada.raiz)).toContain('Venta del inmueble');
    expect(todo(solicitada.raiz)).toContain('30 de noviembre de 2026');
    expect(hayBoton(solicitada.raiz, 'Aceptar')).toBe(true);

    datos.detalle = detalle({ estado: 'VENCIDO' });
    const vencido = await montar(<TerminacionInquilino />);
    expect(campoDe(vencido.raiz, 'Motivo')).toBeUndefined();
  });

  it('solicitud propia: muestra el motivo y "Cancelar mi solicitud", sin confirmar', async () => {
    datos.detalle = detalle({ terminacion_anticipada: SOLICITADA_POR_INQUILINO });
    const { raiz } = await montar(<TerminacionInquilino />);
    expect(todo(raiz)).toContain('Me mudo de ciudad');
    expect(hayBoton(raiz, 'Cancelar mi solicitud')).toBe(true);
    expect(hayBoton(raiz, 'Aceptar')).toBe(false);
  });

  it('CONFIRMADA: solo informativo (sin acta ni liquidación)', async () => {
    datos.detalle = detalle({
      estado: 'TERMINADO_ANTICIPADAMENTE',
      terminacion_anticipada: { ...SOLICITADA_POR_ARRENDADOR, estado: 'CONFIRMADA' },
    });
    const { raiz } = await montar(<TerminacionInquilino />);
    expect(todo(raiz)).toContain('confirmada');
    expect(todo(raiz)).not.toMatch(/acta|liquidaci/i);
    expect(hayBoton(raiz, 'Aceptar')).toBe(false);
    expect(hayBoton(raiz, 'Cancelar mi solicitud')).toBe(false);
  });

  it('404: "No encontramos este contrato"', async () => {
    datos.detalle = new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x' });
    const { raiz } = await montar(<TerminacionInquilino />);
    expect(todo(raiz)).toContain('No encontramos este contrato');
  });
});

describe('Pantalla de aviso de no renovación', () => {
  it('R4-B: "Dar el aviso" en la barra fija, con la consecuencia y la explicación de la prórroga', async () => {
    const { raiz } = await montar(<AvisoInquilino />);
    expect(enBarraFija(raiz, 'Dar el aviso')).toBe(true);
    expect(textosDe(raiz)).toContain(
      'Sin aviso, el contrato se prorroga automáticamente por el mismo término.',
    );
    expect(textosDe(raiz)).toContain(
      'Al llegar la fecha de fin, el contrato vencerá y no se prorrogará.',
    );
    expect(textosDe(raiz)).toContain('Motivo (opcional)');
  });

  it('dar el aviso con motivo: confirmación, POST con el motivo recortado y mensaje', async () => {
    const { raiz } = await montar(<AvisoInquilino />);
    expect(campoDe(raiz, 'Motivo (opcional)')?.props.maxLength).toBe(1000);
    await escribirEn(raiz, 'Motivo (opcional)', '  Me mudo  ');
    await pulsar(raiz, 'Dar el aviso');
    // Sin la casilla no se envía.
    expect(mockPost).not.toHaveBeenCalled();
    datos.detalle = detalle({ aviso_no_renovacion: AVISO_PROPIO });
    await decidir(raiz, 'Dar el aviso');
    expect(mockPost).toHaveBeenCalledWith('/inquilino/contratos/c1/aviso-no-renovacion', {
      motivo: 'Me mudo',
    });
    expect(todo(raiz)).toContain('Ya diste el aviso');
  });

  it('sin motivo: el POST no lleva cuerpo', async () => {
    const { raiz } = await montar(<AvisoInquilino />);
    datos.detalle = detalle({ aviso_no_renovacion: AVISO_PROPIO });
    await decidir(raiz, 'Dar el aviso');
    expect(mockPost).toHaveBeenCalledWith('/inquilino/contratos/c1/aviso-no-renovacion', undefined);
  });

  it('doble toque: una sola llamada', async () => {
    mockPost.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<AvisoInquilino />);
    await dobleToque(raiz, 'Dar el aviso');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['AVISO_YA_DADO', 'Ya hay un aviso de no renovación para este contrato.'],
    ['CONTRATO_NO_ACTIVO', 'El contrato no está activo.'],
  ])('409 %s: mensaje del diccionario y "Recargar contrato"', async (codigo, mensaje) => {
    mockPost.mockRejectedValueOnce(new ErrorApi({ status: 409, codigo, mensaje: 'x' }));
    const { raiz } = await montar(<AvisoInquilino />);
    await decidir(raiz, 'Dar el aviso');
    expect(todo(raiz)).toContain(mensaje);
    expect(hayBoton(raiz, 'Recargar contrato')).toBe(true);
  });

  it('AVISO_FUERA_DE_PLAZO: explica con la fecha del servidor', async () => {
    mockPost.mockRejectedValueOnce(
      new ErrorApi({
        status: 409,
        codigo: 'AVISO_FUERA_DE_PLAZO',
        mensaje: 'x',
        detalles: { fecha_fin: '2026-12-31' },
      }),
    );
    const { raiz } = await montar(<AvisoInquilino />);
    await decidir(raiz, 'Dar el aviso');
    expect(todo(raiz)).toContain('ya no se puede dar ni cancelar');
    expect(todo(raiz)).toContain('31/12/2026');
  });

  it('sin respuesta: recarga el detalle y compara antes de dejar reintentar', async () => {
    mockPost.mockRejectedValueOnce(new ErrorSinConexion());
    const { raiz } = await montar(<AvisoInquilino />);
    datos.detalle = detalle({ aviso_no_renovacion: AVISO_PROPIO });
    await decidir(raiz, 'Dar el aviso');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(todo(raiz)).toContain('Ya diste el aviso');
  });
});

describe('useAccionContrato conserva su comportamiento para el arrendador', () => {
  function Sonda({ alLeer }: { alLeer: (v: ReturnType<typeof useAccionContrato>) => void }) {
    alLeer(useAccionContrato('c1', 'darAviso'));
    return <Text>sonda</Text>;
  }

  it('por defecto verifica con GET /contratos/:id (no con el portal) tras "sin respuesta"', async () => {
    let accion!: ReturnType<typeof useAccionContrato>;
    await montar(<Sonda alLeer={(v) => (accion = v)} />);
    await act(async () => {
      await accion.iniciar(() => Promise.reject(new ErrorSinConexion()));
    });
    expect(mockGet).toHaveBeenCalledWith('/contratos/c1');
    expect(mockGet).not.toHaveBeenCalledWith('/inquilino/contratos/c1');
  });
});

describe('Más: Mi perfil', () => {
  it('"Mi perfil" va arriba de "Cerrar sesión" y abre /mi-perfil', async () => {
    const { raiz } = await montar(<MasInquilino />);
    const textos = textosDe(raiz);
    expect(textos.indexOf('Mi perfil')).toBeGreaterThan(-1);
    expect(textos.indexOf('Mi perfil')).toBeLessThan(textos.indexOf('Cerrar sesión'));
    await pulsar(raiz, 'Mi perfil');
    expect(mockPush).toHaveBeenCalledWith('/mi-perfil');
  });
});

describe('Mi perfil del inquilino', () => {
  const guardar = async (raiz: Raiz) => {
    await pulsar(raiz, 'Guardar cambios');
    await esperar();
  };

  it('R4-B: "Guardar cambios" en la barra fija; cédula y correo como filas de solo lectura', async () => {
    const { raiz } = await montar(<MiPerfilInquilino />);
    expect(enBarraFija(raiz, 'Guardar cambios')).toBe(true);
    const fijos = raiz.root
      .find((n) => typeof n.type === 'string' && n.props.testID === 'datos-fijos')
      .findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string')
      .map((n) => n.props.children);
    expect(fijos.slice(0, 4)).toEqual([
      'Cédula',
      '1020304050',
      'Correo',
      'camilo@ejemplo.com',
    ]);
  });

  it('muestra nombre y teléfono editables; cédula y correo solo lectura con su explicación', async () => {
    const { raiz } = await montar(<MiPerfilInquilino />);
    expect(mockGet).toHaveBeenCalledWith('/inquilino/perfil');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe('Camilo Pardo');
    expect(campoDe(raiz, 'Celular')?.props.value).toBe('3001234567');
    expect(campoDe(raiz, 'Cédula')).toBeUndefined();
    expect(campoDe(raiz, 'Correo')).toBeUndefined();
    const t = textosDe(raiz);
    expect(t).toContain('1020304050');
    expect(t).toContain('camilo@ejemplo.com');
    expect(t.join(' | ')).toContain('no se cambian aquí');
    expect(t).toContain(
      'Tus contratos conservan los datos que ya tenían',
    );
  });

  it('sin cambios no llama al servidor', async () => {
    const { raiz } = await montar(<MiPerfilInquilino />);
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('No hiciste ningún cambio.');
  });

  it('envía solo lo que cambió (recortado)', async () => {
    const { raiz } = await montar(<MiPerfilInquilino />);
    await escribirEn(raiz, 'Celular', ' 3109998888 ');
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/inquilino/perfil', { telefono: '3109998888' });
    expect(todo(raiz)).toContain('Cambios guardados.');
  });

  it('nombre vacío o de solo espacios: se bloquea', async () => {
    const { raiz } = await montar(<MiPerfilInquilino />);
    await escribirEn(raiz, 'Nombre completo', '   ');
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Escribe tu nombre.');
  });

  it('teléfono vacío: se bloquea', async () => {
    const { raiz } = await montar(<MiPerfilInquilino />);
    await escribirEn(raiz, 'Celular', '');
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(todo(raiz)).toContain('Escribe tu teléfono.');
  });

  it('sin respuesta: avisa y se puede reintentar directo (el PATCH es idempotente)', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion()).mockResolvedValueOnce(PERFIL);
    const { raiz } = await montar(<MiPerfilInquilino />);
    await escribirEn(raiz, 'Celular', '3109998888');
    await guardar(raiz);
    expect(todo(raiz)).toMatch(/No hay conexión/);
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(2);
    expect(todo(raiz)).toContain('Cambios guardados.');
  });

  it.each([
    ['CAMPO_NO_EDITABLE', 'Alguno de los datos que intentas cambiar no se puede editar.'],
    ['SIN_CAMPOS', 'No enviaste ningún dato para cambiar.'],
  ])('400 %s: mensaje claro', async (codigo, mensaje) => {
    mockPatch.mockRejectedValueOnce(new ErrorApi({ status: 400, codigo, mensaje: 'x' }));
    const { raiz } = await montar(<MiPerfilInquilino />);
    await escribirEn(raiz, 'Celular', '3109998888');
    await guardar(raiz);
    expect(todo(raiz)).toContain(mensaje);
  });

  it('doble toque en "Guardar cambios": una sola llamada', async () => {
    mockPatch.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar(<MiPerfilInquilino />);
    await escribirEn(raiz, 'Celular', '3109998888');
    const boton = botonDe(raiz, 'Guardar cambios');
    await act(async () => {
      boton.props.onPress();
      boton.props.onPress();
    });
    expect(mockPatch).toHaveBeenCalledTimes(1);
  });

  it('error al cargar: aviso y "Reintentar"', async () => {
    datos.perfil = new ErrorSinConexion();
    const { raiz } = await montar(<MiPerfilInquilino />);
    expect(todo(raiz)).toMatch(/No hay conexión/);
    datos.perfil = PERFIL;
    await pulsar(raiz, 'Reintentar');
    expect(campoDe(raiz, 'Nombre completo')?.props.value).toBe('Camilo Pardo');
  });
});

describe('Foto de la cédula del inquilino', () => {
  it('sube con el campo "foto" a /inquilino/perfil/foto-cedula, con vista previa, y refresca el perfil', async () => {
    let terminar!: (v: unknown) => void;
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubir.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await montar(<MiPerfilInquilino />);
    await pulsar(raiz, 'Poner foto');
    await pulsar(raiz, 'Elegir de la galería');
    expect(mockSubir).toHaveBeenCalledWith('/inquilino/perfil/foto-cedula', 'foto', FOTO);
    expect(raiz.root.findAllByType(Image)[0].props.source).toMatchObject({ uri: FOTO.uri });
    const antes = llamadasA('/inquilino/perfil');
    await act(async () => terminar(PERFIL));
    await esperar();
    expect(llamadasA('/inquilino/perfil')).toBeGreaterThan(antes);
  });

  it('documento sensible: caché solo en memoria y sin clave de caché', async () => {
    datos.perfil = {
      ...PERFIL,
      foto_cedula_url: 'https://b.test/s/inquilinos/i1/cedula.jpg?token=SECRETO',
    };
    const { raiz } = await montar(<MiPerfilInquilino />);
    const imagen = raiz.root.findAllByType(Image)[0];
    expect(imagen.props.cachePolicy).toBe('memory');
    expect(imagen.props.source.cacheKey).toBeUndefined();
  });

  it('si falla: mensaje en español sin URL ni datos del documento, y se puede reintentar', async () => {
    datos.perfil = {
      ...PERFIL,
      foto_cedula_url: 'https://b.test/s/inquilinos/i1/cedula.jpg?token=SECRETO',
    };
    mockElegir.mockResolvedValue({ tipo: 'elegida', archivo: FOTO });
    mockSubir
      .mockRejectedValueOnce(
        new ErrorApi({ status: 415, codigo: 'ARCHIVO_CONTENIDO_INVALIDO', mensaje: 'x' }),
      )
      .mockResolvedValue(PERFIL);
    const { raiz } = await montar(<MiPerfilInquilino />);
    await pulsar(raiz, 'Cambiar foto');
    await pulsar(raiz, 'Elegir de la galería');
    const t = textosDe(raiz);
    expect(t).toContain('Esa foto no es válida. Usa una imagen JPG o PNG.');
    expect(t.join('|')).not.toMatch(/SECRETO|b\.test|cedula\.jpg/);
    await pulsar(raiz, 'Reintentar');
    expect(mockSubir).toHaveBeenCalledTimes(2);
  });
});

describe('contrato seleccionado al cerrar sesión (sigue limpiándose con Más)', () => {
  it('"Cerrar sesión" sigue disponible junto a "Mi perfil"', async () => {
    let valor!: ReturnType<typeof useContratoSeleccionado>;
    function Sonda() {
      valor = useContratoSeleccionado();
      return null;
    }
    const { raiz } = await montar(
      <>
        <Sonda />
        <MasInquilino />
      </>,
    );
    expect(hayBoton(raiz, 'Cerrar sesión')).toBe(true);
    expect(valor.contratoId).toBe('c1');
  });
});
